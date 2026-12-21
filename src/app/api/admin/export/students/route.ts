import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { getAdminSession, isAdminRole } from '@/lib/auth';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Downloads the full student database as an Excel file (also re-uploadable to update details). */
export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(req.url);
  const programmeCode = url.searchParams.get('programme');

  const students = await db.student.findMany({
    where: programmeCode ? { programme: { code: programmeCode } } : undefined,
    orderBy: [{ programme: { code: 'asc' } }, { regNumber: 'asc' }],
    include: { programme: true },
  });

  const header = [
    'Enrollment No. / Registration No.',
    'Roll No.',
    'Name of the Student',
    'Date of Birth (DD/MM/YYYY)',
    'Programme',
    'Batch',
  ];
  const toDMY = (iso: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? `${m[3]}/${m[2]}/${m[1]}` : iso || '';
  };
  const rows = students.map((s) => [s.regNumber, s.rollNumber, s.name, toDMY(s.dob), s.programme.code, s.batch]);

  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  // Keep the first column text so long enrollment numbers aren't shown in scientific notation
  for (let r = 1; r <= rows.length; r++) {
    const a = XLSX.utils.encode_cell({ r, c: 0 });
    if (ws[a]) { ws[a].t = 's'; ws[a].z = '@'; }
    const d = XLSX.utils.encode_cell({ r, c: 3 });
    if (ws[d]) { ws[d].t = 's'; ws[d].z = '@'; }
  }
  ws['!cols'] = [{ wch: 30 }, { wch: 20 }, { wch: 32 }, { wch: 24 }, { wch: 12 }, { wch: 16 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Students');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

  const stamp = new Date().toISOString().slice(0, 10);
  const name = `SSU_Student_Database_${programmeCode ? programmeCode + '_' : ''}${stamp}.xlsx`;
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
