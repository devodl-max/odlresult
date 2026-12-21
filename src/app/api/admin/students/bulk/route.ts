import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import * as XLSX from 'xlsx';
import { getAdminSession, isAdminRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { formatDobValue, isValidIsoDob } from '@/lib/date-utils';
import { logAudit } from '@/lib/audit';

/**
 * Bulk-updates student details (name, roll number, date of birth) from a re-uploaded
 * copy of the "Download student database" sheet. Matches rows on the
 * "Enrollment No. / Registration No." column. Phase 1 (apply=false) returns a diff;
 * phase 2 (apply=true) writes the confirmed changes. Programme and batch are not changed here.
 */

const squash = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

interface FieldChange {
  regNumber: string;
  field: 'name' | 'roll' | 'dob';
  from: string;
  to: string;
}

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
    const filename = path.basename(file.name || 'students.xlsx');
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
    const rollCol = header.findIndex((v) => squash(v) === 'rollno' || squash(v).includes('rollnumber') || squash(v) === 'roll');
    const nameCol = header.findIndex((v) => squash(v).includes('nameofthestudent') || squash(v) === 'name' || squash(v) === 'studentname');
    const dobCol = header.findIndex((v) => squash(v) === 'dob' || squash(v).includes('dateofbirth') || squash(v).includes('birth'));

    const invalid: Array<{ row: number; regNumber: string; reason: string }> = [];
    // regNumber -> intended values (only columns present in the sheet are considered)
    const intended = new Map<string, { name?: string; roll?: string; dob?: string }>();

    matrix.slice(headerIdx + 1).forEach((row, i) => {
      const regNumber = String(row?.[regCol] ?? '').trim();
      if (!regNumber) return;
      const rowNo = headerIdx + 2 + i;
      const entry: { name?: string; roll?: string; dob?: string } = {};

      if (nameCol !== -1) {
        const name = String(row?.[nameCol] ?? '').trim();
        if (name) entry.name = name;
      }
      if (rollCol !== -1) {
        const roll = String(row?.[rollCol] ?? '').trim();
        if (roll) entry.roll = roll;
      }
      if (dobCol !== -1) {
        const rawDob = String(row?.[dobCol] ?? '').trim();
        if (rawDob) {
          const dob = formatDobValue(rawDob);
          if (isValidIsoDob(dob)) entry.dob = dob;
          else invalid.push({ row: rowNo, regNumber, reason: `invalid date "${rawDob}"` });
        }
      }
      if (entry.name || entry.roll || entry.dob) intended.set(regNumber, entry);
    });

    const existing = await db.student.findMany({
      where: { regNumber: { in: Array.from(intended.keys()) } },
      select: { id: true, regNumber: true, name: true, rollNumber: true, dob: true },
    });
    const byReg = new Map(existing.map((s) => [s.regNumber, s]));
    const known = new Set(existing.map((s) => s.regNumber));
    const unknown = Array.from(intended.keys()).filter((r) => !known.has(r));

    // Build the per-field change list and detect roll-number collisions
    const changes: FieldChange[] = [];
    const rollErrors: string[] = [];
    const takenRolls = new Map<string, string>(); // roll -> regNumber claiming it (existing + within sheet)
    existing.forEach((s) => takenRolls.set(s.rollNumber, s.regNumber));

    const toWrite: { id: string; regNumber: string; data: { name?: string; rollNumber?: string; dob?: string } }[] = [];

    for (const s of existing) {
      const want = intended.get(s.regNumber)!;
      const data: { name?: string; rollNumber?: string; dob?: string } = {};

      if (want.name && want.name !== s.name) {
        changes.push({ regNumber: s.regNumber, field: 'name', from: s.name, to: want.name });
        data.name = want.name;
      }
      if (want.dob && want.dob !== s.dob) {
        changes.push({ regNumber: s.regNumber, field: 'dob', from: s.dob || '(none)', to: want.dob });
        data.dob = want.dob;
      }
      if (want.roll && want.roll !== s.rollNumber) {
        const claimant = takenRolls.get(want.roll);
        if (claimant && claimant !== s.regNumber) {
          rollErrors.push(`Roll ${want.roll} for ${s.regNumber} already belongs to ${claimant}.`);
        } else {
          takenRolls.delete(s.rollNumber);
          takenRolls.set(want.roll, s.regNumber);
          changes.push({ regNumber: s.regNumber, field: 'roll', from: s.rollNumber, to: want.roll });
          data.rollNumber = want.roll;
        }
      }
      if (Object.keys(data).length) toWrite.push({ id: s.id, regNumber: s.regNumber, data });
    }

    if (apply) {
      if (rollErrors.length) {
        return NextResponse.json({ error: rollErrors.join(' ') }, { status: 409 });
      }
      if (toWrite.length) {
        await db.$transaction(toWrite.map((u) => db.student.update({ where: { id: u.id }, data: u.data })));
        await logAudit({
          adminId: session.id,
          action: 'STUDENT_BULK_EDIT',
          resource: 'STUDENTS',
          details: `Bulk-updated ${toWrite.length} student(s) (${changes.length} field change(s)) from ${filename}`,
        });
      }
    }

    return NextResponse.json({
      success: true,
      applied: apply,
      matched: existing.length,
      changedStudents: toWrite.length,
      changes: changes.slice(0, 300),
      changeCount: changes.length,
      unknown: unknown.slice(0, 50),
      unknownCount: unknown.length,
      invalid: invalid.slice(0, 50),
      invalidCount: invalid.length,
      rollErrors,
    });
  } catch (error) {
    console.error('Student bulk upload failed:', error);
    return NextResponse.json({ error: 'Failed to process the file' }, { status: 500 });
  }
}
