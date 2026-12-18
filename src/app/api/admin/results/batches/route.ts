import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession, isAdminRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { logAudit } from '@/lib/audit';

export async function GET() {
  const session = await getAdminSession();
  if (!session || !isAdminRole(session.role)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const batches = await db.resultBatch.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      programme: true,
      _count: { select: { semesterResults: true } },
    },
  });

  return NextResponse.json({ success: true, batches });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session || !isAdminRole(session.role)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { batchId, action } = (await req.json()) as {
      batchId: string;
      action: 'PUBLISH' | 'UNPUBLISH' | 'DELETE';
    };

    if (!batchId || !action) {
      return NextResponse.json({ error: 'Batch ID and Action required' }, { status: 400 });
    }

    const batch = await db.resultBatch.findUnique({ where: { id: batchId } });
    if (!batch) {
      return NextResponse.json({ error: 'Result batch not found' }, { status: 404 });
    }

    if (action === 'PUBLISH' || action === 'UNPUBLISH') {
      const targetStatus = action === 'PUBLISH' ? 'PUBLISHED' : 'UNPUBLISHED';
      const now = new Date();
      // Grade cards show the date the result was declared, i.e. published
      const declarationDate = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });

      const updatedResults = await db.$transaction(async (tx) => {
        await tx.resultBatch.update({
          where: { id: batchId },
          data: { status: targetStatus, publishedAt: action === 'PUBLISH' ? now : batch.publishedAt },
        });
        return tx.semesterResult.updateMany({
          where: { resultBatchId: batchId },
          data: action === 'PUBLISH' ? { status: targetStatus, declarationDate } : { status: targetStatus },
        });
      });

      await logAudit({
        adminId: session.id,
        action: `BATCH_${action}`,
        resource: 'RESULT_BATCH',
        details: `Batch ${batchId} ${targetStatus} (${updatedResults.count} student results updated)`,
      });

      return NextResponse.json({ success: true, status: targetStatus, updatedCount: updatedResults.count });
    }

    if (action === 'DELETE') {
      await db.$transaction([
        db.semesterResult.deleteMany({ where: { resultBatchId: batchId } }),
        db.resultBatch.delete({ where: { id: batchId } }),
      ]);

      await logAudit({
        adminId: session.id,
        action: 'BATCH_DELETE',
        resource: 'RESULT_BATCH',
        details: `Deleted result batch ${batchId}`,
      });

      return NextResponse.json({ success: true, deleted: true });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Batch action failed:', error);
    return NextResponse.json({ error: 'Failed to update result batch' }, { status: 500 });
  }
}
