import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// Read programmes per request; without this Next.js freezes the list at build time
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const programmes = await db.programme.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, code: true, name: true },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json({ success: true, programmes }, {
      headers: {
        'Cache-Control': 'public, max-age=300, s-maxage=600',
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, programmes: [] }, { status: 500 });
  }
}
