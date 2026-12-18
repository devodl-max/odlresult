import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import * as XLSX from 'xlsx';
import { getAdminSession, isAdminRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { formatDobValue, isValidIsoDob } from '@/lib/date-utils';
import { logAudit } from '@/lib/audit';

/**
 * Sets students' dates of birth (their portal password) from a sheet with an
 * "Enrollment No. / Registration No." column and a "Date of Birth" column.
 * The COE marks sheets carry no DOB, so this runs after importing marks.
 */

const squash = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session || !isAdminRole(session.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file');
    const apply = formData.get('apply') === 'true';
    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'Choose a file' }, { status: 400 });
    }
    const filename = path.basename(file.name || 'dob.xlsx');
    if (!/\.(xlsx|xls|csv)$/i.test(filename) || file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'Upload an Excel or CSV file under 5 MB.' }, { status: 400 });
    }

    const isText = /\.csv$/i.test(filename);
    let matrix: any[][];
    try {
      const wb = XLSX.read(Buffer.from(await file.arrayBuffer()), { type: 'buffer', raw: isText });
      matrix = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: true });
    } catch {
      return NextResponse.json({ error: 'The file could not be read as a spreadsheet.' }, { status: 400 });
    }

    const headerIdx = matrix.slice(0, 15).findIndex((r) => (r || []).some((v) => /enrollment|registration|regdno|regno/.test(squash(v))));
    if (headerIdx === -1) {
      return NextResponse.json({ error: 'No "Enrollment No. / Registration No." column found.' }, { status: 400 });
    }
    const header = matrix[headerIdx];
    const regCol = header.findIndex((v) => /enrollment|registration|regdno|regno/.test(squash(v)));
    const dobCol = header.findIndex((v) => squash(v) === 'dob' || squash(v).includes('dateofbirth') || squash(v).includes('birth'));
    if (dobCol === -1) {
      return NextResponse.json({ error: 'No "Date of Birth" column found.' }, { status: 400 });
    }

    const invalid: Array<{ row: number; regNumber: string; value: string }> = [];
    const updates = new Map<string, string>();
    matrix.slice(headerIdx + 1).forEach((row, i) => {
      const regNumber = String(row?.[regCol] ?? '').trim();
      const rawDob = String(row?.[dobCol] ?? '').trim();
      if (!regNumber && !rawDob) return;
      const dob = formatDobValue(rawDob);
      if (!regNumber || !isValidIsoDob(dob)) {
        invalid.push({ row: headerIdx + 2 + i, regNumber, value: rawDob });
        return;
      }
      updates.set(regNumber, dob);
    });

    const existing = await db.student.findMany({
      where: { regNumber: { in: Array.from(updates.keys()) } },
      select: { id: true, regNumber: true, dob: true },
    });
    const known = new Set(existing.map((s) => s.regNumber));
    const unknown = Array.from(updates.keys()).filter((r) => !known.has(r));
    const changed = existing.filter((s) => s.dob !== updates.get(s.regNumber));

    if (apply && changed.length) {
      await db.$transaction(changed.map((s) => db.student.update({ where: { id: s.id }, data: { dob: updates.get(s.regNumber)! } })));
      await logAudit({
        adminId: session.id,
        action: 'STUDENT_DOB_UPLOAD',
        resource: 'STUDENTS',
        details: `Set date of birth for ${changed.length} student(s) from ${filename}`,
      });
    }

    return NextResponse.json({
      success: true,
      applied: apply,
      matched: existing.length,
      changed: changed.length,
      replacingExisting: changed.filter((s) => s.dob).length,
      unknown: unknown.slice(0, 50),
      unknownCount: unknown.length,
      invalid: invalid.slice(0, 50),
      invalidCount: invalid.length,
    });
  } catch (error) {
    console.error('DOB upload failed:', error);
    return NextResponse.json({ error: 'Failed to process the file' }, { status: 500 });
  }
}
