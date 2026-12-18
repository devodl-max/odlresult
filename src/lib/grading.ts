/**
 * Grading rules from the official SSU Semester Grade Card.
 *
 * The grade scale on the card is in grade points (9.00 - 10.00 = O, 8.00 < 9.00 = A+ ...).
 * A component or course percentage maps to the same bands divided by ten, so 86.6% sits in
 * the 8.00 < 9.00 band and gets A+ (grade point 9).
 */

export interface GradeBand {
  minPercent: number;
  grade: string;
  gradePoint: number;
}

export const GRADE_BANDS: GradeBand[] = [
  { minPercent: 90, grade: 'O', gradePoint: 10 },
  { minPercent: 80, grade: 'A+', gradePoint: 9 },
  { minPercent: 70, grade: 'A', gradePoint: 8 },
  { minPercent: 60, grade: 'B+', gradePoint: 7 },
  { minPercent: 55, grade: 'B', gradePoint: 6 },
  { minPercent: 50, grade: 'C', gradePoint: 5 },
  { minPercent: 40, grade: 'D', gradePoint: 4 },
  { minPercent: 0, grade: 'F', gradePoint: 0 },
];

/** Course status values shown in the "Semester Result Status" column */
export type CourseStatus = 'PASS' | 'FAIL' | 'IA' | 'RW';

/** Overall semester result */
export type SemesterOutcome = 'PASS' | 'FAIL' | 'INCOMPLETE' | 'WITHHELD';

const round2 = (n: number) => Math.round(n * 100) / 100;

export function gradeForPercent(percent: number): GradeBand {
  const p = round2(percent);
  return GRADE_BANDS.find((b) => p >= b.minPercent) ?? GRADE_BANDS[GRADE_BANDS.length - 1];
}

export interface CourseGradeInput {
  credits: number;
  gradePoint: number | null;
  status: string;
}

/**
 * Semester result and SGPA.
 * - Any withheld course: result WITHHELD, no SGPA.
 * - Any incomplete course (assignment not submitted / absent in end-term): INCOMPLETE, no SGPA.
 * - Otherwise SGPA = Σ(credits × grade point) / Σ credits, and FAIL if any course is F.
 */
export function calculateSemesterResult(courses: CourseGradeInput[]): { sgpa: number | null; resultStatus: SemesterOutcome } {
  const statuses = courses.map((c) => String(c.status).toUpperCase());
  if (statuses.includes('RW')) return { sgpa: null, resultStatus: 'WITHHELD' };
  if (statuses.includes('IA')) return { sgpa: null, resultStatus: 'INCOMPLETE' };

  let credits = 0;
  let weighted = 0;
  for (const c of courses) {
    credits += c.credits;
    weighted += c.credits * (c.gradePoint ?? 0);
  }
  const sgpa = credits > 0 ? round2(weighted / credits) : null;
  return { sgpa, resultStatus: statuses.includes('FAIL') ? 'FAIL' : 'PASS' };
}

/** "8" for whole numbers, otherwise up to two decimals; blank when there is no grade point. */
export function formatGradePoint(gp: number | null | undefined): string {
  if (gp === null || gp === undefined || Number.isNaN(gp)) return '';
  return Number.isInteger(gp) ? String(gp) : String(round2(gp));
}

export function formatSgpa(sgpa: number | null | undefined): string {
  if (sgpa === null || sgpa === undefined || Number.isNaN(sgpa)) return '—';
  return sgpa.toFixed(2);
}
