import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { db } from './db';
import { calculateSemesterResult } from './grading';

/**
 * Bulk import of one result batch (one programme / semester / session).
 *
 * Runs a fixed number of queries regardless of class size so it stays well inside the
 * transaction timeout. Grade card PDFs are not generated here: the download routes render
 * them on demand from the stored results.
 */

export interface ImportCourseResult {
  courseCode: string;
  courseTitle: string;
  credits: number;
  internalMarks?: number | null;
  externalMarks?: number | null;
  totalMarks?: number | null;
  remarks?: string | null;
  assignmentGrade: string;
  endTermGrade: string;
  finalGrade: string;
  gradePoint: number | null;
  status: string;
}

export interface ImportStudentRecord {
  regNumber: string;
  rollNumber: string;
  studentName: string;
  /** YYYY-MM-DD, or '' to keep an existing student's DOB */
  dob: string;
  courses: ImportCourseResult[];
}

export interface ImportBatchMeta {
  programmeCode: string;
  programmeName?: string;
  department: string;
  semester: string;
  academicSession: string;
  examSession: string;
  examType: string;
  viewType: string;
  batch: string;
  sourceFile: string;
  uploadedBy: string;
  declarationDate: string;
}

export interface ImportPreconditions {
  /** New students (not yet in the database) with no DOB in the sheet: they cannot log in until one is uploaded */
  newStudentsMissingDob: string[];
  /** Existing results for these students in the same semester + academic session */
  conflictingResults: number;
}

const TRANSACTION_OPTIONS = { maxWait: 15_000, timeout: 60_000 };

export async function checkImportPreconditions(
  students: ImportStudentRecord[],
  semester: string,
  academicSession: string
): Promise<ImportPreconditions> {
  const existing = await db.student.findMany({
    where: { regNumber: { in: students.map((s) => s.regNumber) } },
    select: { id: true, regNumber: true },
  });
  const existingRegs = new Set(existing.map((s) => s.regNumber));

  const conflictingResults = existing.length
    ? await db.semesterResult.count({
        where: { studentId: { in: existing.map((s) => s.id) }, semester, academicSession },
      })
    : 0;

  return {
    newStudentsMissingDob: students.filter((s) => !s.dob && !existingRegs.has(s.regNumber)).map((s) => s.regNumber),
    conflictingResults,
  };
}

export function calculateSgpa(courses: ImportCourseResult[]) {
  return calculateSemesterResult(courses);
}

export interface ReuploadChange {
  regNumber: string;
  studentName: string;
  courseCode: string;
  kind: 'changed' | 'added' | 'removed';
  before: string;
  after: string;
}

export interface ReuploadDiff {
  changes: ReuploadChange[];
  changedStudents: number;
  newStudents: number;
}

const markLabel = (total: number | null | undefined, grade: string, status: string) => {
  const g = grade || status;
  return total === null || total === undefined ? `${status}` : `${total} (${g})`;
};

/**
 * Compares the marks about to be imported against the results already stored for the same
 * students in this semester + academic session, so the admin sees exactly what an overwrite changes.
 */
export async function computeReuploadDiff(
  students: ImportStudentRecord[],
  semester: string,
  academicSession: string
): Promise<ReuploadDiff> {
  const regs = students.map((s) => s.regNumber);
  const existingStudents = await db.student.findMany({
    where: { regNumber: { in: regs } },
    select: { id: true, regNumber: true },
  });
  const idByReg = new Map(existingStudents.map((s) => [s.regNumber, s.id]));
  const existing = existingStudents.length
    ? await db.semesterResult.findMany({
        where: { studentId: { in: existingStudents.map((s) => s.id) }, semester, academicSession },
        include: { courseResults: { include: { course: { select: { code: true } } } } },
      })
    : [];
  const existingByStudent = new Map(existing.map((sr) => [sr.studentId, sr]));

  const changes: ReuploadChange[] = [];
  const changedStudents = new Set<string>();
  let newStudents = 0;

  for (const s of students) {
    const sid = idByReg.get(s.regNumber);
    const prior = sid ? existingByStudent.get(sid) : undefined;
    if (!prior) {
      newStudents++;
      continue; // brand-new result; the overwrite warning already counts new students separately
    }
    const priorByCode = new Map(prior.courseResults.map((cr) => [cr.course.code, cr]));
    const newCodes = new Set(s.courses.map((c) => c.courseCode));

    for (const c of s.courses) {
      const old = priorByCode.get(c.courseCode);
      const after = markLabel(c.totalMarks ?? null, c.finalGrade, c.status);
      if (!old) {
        changes.push({ regNumber: s.regNumber, studentName: s.studentName, courseCode: c.courseCode, kind: 'added', before: '—', after });
        changedStudents.add(s.regNumber);
        continue;
      }
      const before = markLabel(old.totalMarks ?? null, old.finalGrade, old.status);
      if (before !== after) {
        changes.push({ regNumber: s.regNumber, studentName: s.studentName, courseCode: c.courseCode, kind: 'changed', before, after });
        changedStudents.add(s.regNumber);
      }
    }
    for (const cr of prior.courseResults) {
      if (!newCodes.has(cr.course.code)) {
        changes.push({ regNumber: s.regNumber, studentName: s.studentName, courseCode: cr.course.code, kind: 'removed', before: markLabel(cr.totalMarks ?? null, cr.finalGrade, cr.status), after: '—' });
        changedStudents.add(s.regNumber);
      }
    }
  }

  return { changes, changedStudents: changedStudents.size, newStudents };
}

export async function importResultBatch(
  students: ImportStudentRecord[],
  meta: ImportBatchMeta,
  options: { overwrite: boolean }
): Promise<{ batchId: string; studentsCount: number; rowsCount: number }> {
  return db.$transaction(async (tx) => {
    let programme = await tx.programme.findUnique({ where: { code: meta.programmeCode } });
    if (!programme) {
      programme = await tx.programme.create({
        data: {
          code: meta.programmeCode,
          name: meta.programmeName || `${meta.programmeCode} Programme`,
          department: meta.department,
        },
      });
    }

    const batchRecord = await tx.resultBatch.create({
      data: {
        programmeId: programme.id,
        semester: meta.semester,
        batch: meta.batch,
        academicSession: meta.academicSession,
        examinationSession: meta.examSession,
        examinationType: meta.examType,
        viewType: meta.viewType,
        sourceFile: meta.sourceFile,
        status: 'DRAFT',
        uploadedBy: meta.uploadedBy,
      },
    });

    // ── Students: create new ones, bulk-update existing ones ─────────────
    const existing = await tx.student.findMany({
      where: { regNumber: { in: students.map((s) => s.regNumber) } },
      select: { id: true, regNumber: true },
    });
    const studentIdByReg = new Map(existing.map((s) => [s.regNumber, s.id]));

    const newStudents = students.filter((s) => !studentIdByReg.has(s.regNumber));
    newStudents.forEach((s) => studentIdByReg.set(s.regNumber, randomUUID()));
    if (newStudents.length) {
      await tx.student.createMany({
        data: newStudents.map((s) => ({
          id: studentIdByReg.get(s.regNumber)!,
          regNumber: s.regNumber,
          rollNumber: s.rollNumber,
          name: s.studentName,
          dob: s.dob,
          programmeId: programme!.id,
          batch: meta.batch,
        })),
      });
    }

    const updates = students.filter((s) => existing.some((e) => e.regNumber === s.regNumber));
    if (updates.length) {
      // One statement for all existing students; a blank DOB keeps the stored one
      await tx.$executeRaw`
        UPDATE "ssu_results"."Student" AS s SET
          "name" = v.name,
          "rollNumber" = v.roll,
          "dob" = COALESCE(NULLIF(v.dob, ''), s."dob"),
          "programmeId" = ${programme.id},
          "batch" = ${meta.batch},
          "updatedAt" = NOW()
        FROM UNNEST(
          ${updates.map((s) => studentIdByReg.get(s.regNumber)!)}::text[],
          ${updates.map((s) => s.studentName)}::text[],
          ${updates.map((s) => s.rollNumber)}::text[],
          ${updates.map((s) => s.dob)}::text[]
        ) AS v(id, name, roll, dob)
        WHERE s."id" = v.id`;
    }

    // ── Courses: reuse by code, create the missing ones ──────────────────
    const courseByCode = new Map<string, ImportCourseResult>();
    students.forEach((s) => s.courses.forEach((c) => courseByCode.set(c.courseCode, c)));
    const codes = Array.from(courseByCode.keys());

    const knownCourses = await tx.course.findMany({ where: { code: { in: codes } }, select: { code: true } });
    const known = new Set(knownCourses.map((c) => c.code));
    const missingCourses = codes.filter((code) => !known.has(code));
    if (missingCourses.length) {
      await tx.course.createMany({
        data: missingCourses.map((code) => ({
          code,
          title: courseByCode.get(code)!.courseTitle,
          credits: courseByCode.get(code)!.credits,
          programmeId: programme!.id,
          semester: meta.semester,
        })),
        skipDuplicates: true,
      });
    }
    const courseIdByCode = new Map(
      (await tx.course.findMany({ where: { code: { in: codes } }, select: { id: true, code: true } })).map((c) => [
        c.code,
        c.id,
      ])
    );

    // ── Replace earlier results for this semester when overwriting ───────
    const studentIds = students.map((s) => studentIdByReg.get(s.regNumber)!);
    if (options.overwrite) {
      await tx.semesterResult.deleteMany({
        where: { studentId: { in: studentIds }, semester: meta.semester, academicSession: meta.academicSession },
      });
    }

    // ── Results ──────────────────────────────────────────────────────────
    const semesterRows: Prisma.SemesterResultCreateManyInput[] = [];
    const courseRows: Prisma.CourseResultCreateManyInput[] = [];

    for (const s of students) {
      const semesterResultId = randomUUID();
      const { sgpa, resultStatus } = calculateSgpa(s.courses);
      semesterRows.push({
        id: semesterResultId,
        studentId: studentIdByReg.get(s.regNumber)!,
        resultBatchId: batchRecord.id,
        semester: meta.semester,
        academicSession: meta.academicSession,
        examSession: meta.examSession,
        examType: meta.examType,
        viewType: meta.viewType,
        sgpa,
        resultStatus,
        declarationDate: meta.declarationDate,
        status: 'DRAFT',
      });
      for (const c of s.courses) {
        courseRows.push({
          semesterResultId,
          courseId: courseIdByCode.get(c.courseCode)!,
          credits: c.credits,
          internalMarks: c.internalMarks ?? null,
          externalMarks: c.externalMarks ?? null,
          totalMarks: c.totalMarks ?? null,
          remarks: c.remarks ?? null,
          assignmentGrade: c.assignmentGrade,
          endTermGrade: c.endTermGrade,
          finalGrade: c.finalGrade,
          gradePoint: c.gradePoint,
          status: c.status,
        });
      }
    }

    await tx.semesterResult.createMany({ data: semesterRows });
    await tx.courseResult.createMany({ data: courseRows });

    if (options.overwrite) {
      // Drop earlier batches for the same semester that no longer hold any results
      await tx.resultBatch.deleteMany({
        where: {
          id: { not: batchRecord.id },
          programmeId: programme.id,
          semester: meta.semester,
          academicSession: meta.academicSession,
          semesterResults: { none: {} },
        },
      });
    }

    return {
      batchId: batchRecord.id,
      studentsCount: students.length,
      rowsCount: courseRows.length,
    };
  }, TRANSACTION_OPTIONS);
}
