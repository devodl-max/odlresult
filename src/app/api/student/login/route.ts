import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import {
  STUDENT_LOCKOUT,
  checkRateLimit,
  clearFailedAttempts,
  getClientIp,
  isLockedOut,
  recordFailedAttempt,
} from '@/lib/rate-limit';
import { createStudentToken, setStudentSessionCookie } from '@/lib/student-auth';
import { formatDobValue } from '@/lib/date-utils';

const INVALID_DETAILS = 'Invalid registration number, date of birth, or programme.';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    // Generous per-IP cap: a whole campus can share one IP on result day. The per-student lockout below
    // (10 wrong DOBs per registration number per 15 minutes) is what stops guessing.
    const rateLimit = await checkRateLimit(`student_login:${ip}`, 300, 60);

    if (!rateLimit.success) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a minute before trying again.' },
        { status: 429 }
      );
    }

    const { regNumber, dob, programmeId } = (await req.json().catch(() => ({}))) || {};

    if (
      typeof regNumber !== 'string' || !regNumber.trim() ||
      typeof dob !== 'string' || !dob.trim() ||
      typeof programmeId !== 'string' || !programmeId.trim()
    ) {
      return NextResponse.json({ error: INVALID_DETAILS }, { status: 400 });
    }

    const cleanReg = regNumber.trim();
    const cleanDob = formatDobValue(dob);
    const lockoutKey = `student:${cleanReg.toUpperCase()}`;

    if (await isLockedOut(lockoutKey, STUDENT_LOCKOUT.maxFailures)) {
      return NextResponse.json(
        { error: 'Too many failed attempts for this registration number. Please try again in 15 minutes.' },
        { status: 429 }
      );
    }

    // Resolve target programme by ID or Code
    const targetProgramme = await db.programme.findUnique({
      where: { id: programmeId },
    });

    const progIds = new Set<string>([programmeId]);
    if (targetProgramme) {
      // Include any other Programme records with matching code
      const matchingProgs = await db.programme.findMany({
        where: { code: targetProgramme.code },
        select: { id: true },
      });
      matchingProgs.forEach((p) => progIds.add(p.id));
    }

    // Look up by registration number (indexed) instead of scanning the whole programme.
    // Exact-case variants first; fall back to a case-insensitive match for legacy data.
    const include = {
      programme: true,
      semesterResults: { where: { status: 'PUBLISHED' }, take: 1 },
    } as const;
    const regVariants = Array.from(new Set([cleanReg, cleanReg.toUpperCase(), cleanReg.toLowerCase()]));
    let candidates = await db.student.findMany({
      where: { regNumber: { in: regVariants }, programmeId: { in: Array.from(progIds) } },
      include,
    });
    if (candidates.length === 0) {
      candidates = await db.student.findMany({
        where: {
          regNumber: { equals: cleanReg, mode: 'insensitive' },
          programmeId: { in: Array.from(progIds) },
        },
        include,
      });
    }

    const student = candidates.find((s) => {
      const studentCleanDob = formatDobValue(s.dob);
      return studentCleanDob === cleanDob || s.dob.trim() === dob.trim();
    });

    if (!student || !student.semesterResults || student.semesterResults.length === 0) {
      await recordFailedAttempt(lockoutKey, STUDENT_LOCKOUT.windowSeconds);
      // Anti-enumeration generic error response
      return NextResponse.json({ error: INVALID_DETAILS }, { status: 401 });
    }

    await clearFailedAttempts(lockoutKey);

    // Create session token
    const token = await createStudentToken({
      studentId: student.id,
      regNumber: student.regNumber,
      name: student.name,
      programmeId: student.programme.id,
      programmeName: student.programme.name,
    });

    await setStudentSessionCookie(token);

    return NextResponse.json({
      success: true,
      student: {
        name: student.name,
        regNumber: student.regNumber,
        programmeName: student.programme.name,
      },
    });
  } catch (error) {
    console.error('[Student Login Error]:', error);
    return NextResponse.json(
      { error: 'An unexpected system error occurred. Please try again later.' },
      { status: 500 }
    );
  }
}
