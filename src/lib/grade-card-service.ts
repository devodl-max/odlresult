import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Prisma } from '@prisma/client';
import { generateMultiSemesterGradeCardPdf, GradeCardPdfData } from './pdf-generator';

/**
 * Builds official grade card PDFs and caches them on disk.
 *
 * A PDF is rendered once per result version: the cache key covers every value printed on the card,
 * so a re-import, a credit change or a new declaration date produces a fresh file automatically.
 * On result day this turns ~300 ms of PDF rendering per download into a file read.
 */

export const gradeCardInclude = {
  student: { include: { programme: true } },
  courseResults: { include: { course: true }, orderBy: { course: { code: 'asc' } } },
  resultBatch: true,
} satisfies Prisma.SemesterResultInclude;

export type GradeCardResult = Prisma.SemesterResultGetPayload<{ include: typeof gradeCardInclude }>;

// On Vercel only /tmp is writable, so default there when no path is configured
const CACHE_DIR = path.resolve(
  /*turbopackIgnore: true*/ process.env.GRADE_CARD_STORAGE_PATH ||
    (process.env.VERCEL ? '/tmp/grade-cards' : path.join(process.cwd(), 'storage', 'grade-cards'))
);
// Bump when the PDF layout changes so cached files are re-rendered
const LAYOUT_VERSION = '2026-12-v3';

function formatDeclaration(result: GradeCardResult): string {
  if (result.declarationDate) return result.declarationDate;
  const published = result.resultBatch?.publishedAt;
  return published
    ? published.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })
    : '';
}

export function toGradeCardData(result: GradeCardResult): GradeCardPdfData {
  return {
    studentName: result.student.name,
    regNumber: result.student.regNumber,
    rollNumber: result.student.rollNumber,
    programmeName: result.student.programme.name,
    academicSession: result.academicSession,
    examSession: result.examSession,
    examType: result.examType,
    viewType: result.viewType,
    batch: result.resultBatch?.batch || result.student.batch,
    semester: result.semester,
    sgpa: result.sgpa,
    resultStatus: result.resultStatus,
    declarationDate: formatDeclaration(result),
    courses: result.courseResults.map((c) => ({
      code: c.course.code,
      title: c.course.title,
      credits: c.credits ?? c.course.credits,
      internalMarks: c.internalMarks,
      externalMarks: c.externalMarks,
      totalMarks: c.totalMarks,
      remarks: c.remarks ?? undefined,
      assignmentGrade: c.assignmentGrade,
      endTermGrade: c.endTermGrade,
      finalGrade: c.finalGrade,
      gradePoint: c.gradePoint,
      status: c.status,
    })),
  };
}

const inFlight = new Map<string, Promise<Buffer>>();

/** Returns the PDF for one or more semester results (one page each), rendering it only if not cached. */
export async function getGradeCardPdf(results: GradeCardResult[]): Promise<Buffer> {
  const data = results.map(toGradeCardData);
  const key = crypto.createHash('sha256').update(LAYOUT_VERSION).update(JSON.stringify(data)).digest('hex').slice(0, 40);
  const file = path.join(/*turbopackIgnore: true*/ CACHE_DIR, `${key}.pdf`);

  try {
    return await fs.promises.readFile(file);
  } catch {
    // not cached yet
  }

  // Concurrent requests for the same card share one render
  const pending = inFlight.get(key);
  if (pending) return pending;

  const render = (async () => {
    await fs.promises.mkdir(CACHE_DIR, { recursive: true });
    const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    try {
      await generateMultiSemesterGradeCardPdf(data, tmp);
      await fs.promises.rename(tmp, file);
    } catch (error) {
      await fs.promises.rm(tmp, { force: true });
      throw error;
    }
    return fs.promises.readFile(file);
  })();
  inFlight.set(key, render);
  try {
    return await render;
  } finally {
    inFlight.delete(key);
  }
}
