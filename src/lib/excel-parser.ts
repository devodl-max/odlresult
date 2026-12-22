import * as XLSX from 'xlsx';
import { formatDobValue, isValidIsoDob } from '@/lib/date-utils';
import { componentMinimumApplies, finalBandForCourse, gradeForPercent } from '@/lib/grading';

/**
 * Reader for the Controller of Examinations (COE) marks sheets, e.g.
 * "Aug 2025 Batch - 1st Sem BBA Marks - January 2026 Exam (Final) - For COE.xlsx".
 *
 * Layout (one sheet per programme / semester):
 *   [optional banner row]  "... (FOR REFERENCE)" | "... (FOR RESULT PUBLICATION)"   (backlog sheets only)
 *   course header row      title block (A:D) | "1ST SEMESTER - JANUARY 2026 EXAM\nBBC 101 : Environmental Studies" (merged over the course's columns) | ...
 *   column header row      Sl. No. | Enrollment No. / Registration No. | Roll No. | Name of the Student | [Date of Birth] | per-course columns
 *   student rows
 *
 * Per-course columns seen in the COE files:
 *   Assignment Submitted (Yes/No) | Marks Out of 100 | Marks Out of 30 | End Term Exam Appeared (Yes/No) | Marks Out of 70 | Total Out of 100
 *   Marks Out of 100 | Marks Out of 30 | Marks Out of 70 | Total Out of 100                      (no Yes/No columns)
 *   ... | Marks Out of 100 | Marks Out of 20 | ... | Marks Out of 70 | Marks Out of 30 | Total Out of 50   (end-term rescaled)
 *   Internal Marks Out of 50                                                                     (internal-only course, e.g. UHPC 101)
 *
 * Cell values: numbers, ABS / AB / Absent / No (not submitted or absent), NS, IA, RW, or blank.
 * In a backlog sheet a blank cell in the publication block means "carry the mark from the reference block".
 */

export interface DetectedCourseMapping {
  courseCode: string;
  courseTitle: string;
  credits: number;
  assignmentCol?: string;
  endTermCol?: string;
  totalCol?: string;
  status: 'READY' | 'WARNING' | 'NEEDS_CREDITS';
  note?: string;
  // Maximum marks for each component and the total, plus whether the course is internal-only.
  // Used to re-grade edited marks with the same rules the importer applies.
  maxInternal: number;
  maxExternal: number;
  maxTotal: number;
  internalOnly: boolean;
}

export interface DetectedSheetMetadata {
  semester?: string; // Roman numeral
  examSession?: string; // "January 2026"
  batch?: string; // "August 2025"
  programmeTitle?: string; // "MASTER OF ARTS (YOGA)"
  isBacklog: boolean;
}

export interface MultiCourseInspectionResult {
  filename: string;
  sheetNames: string[];
  selectedSheet: string;
  isMultiCourseLayout: boolean;
  totalRows: number;
  studentRowsCount: number;
  detectedCourses: DetectedCourseMapping[];
  studentMetaCols: {
    regNumberCol: string;
    rollNumberCol: string;
    studentNameCol: string;
    dobCol: string;
  };
  headers: string[];
  detected: DetectedSheetMetadata;
  layoutProblems: string[];
  rawMatrix: any[][];
}

export interface ExcelValidationIssue {
  row: number;
  regNumber?: string;
  studentName?: string;
  courseCode?: string;
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface ProcessedResultRow {
  rowNumber: number;
  regNumber: string;
  rollNumber: string;
  studentName: string;
  dob: string; // YYYY-MM-DD or '' when the sheet has none
  programmeCode: string;
  courseCode: string;
  courseTitle: string;
  credits: number;
  internalMarks: number | null;
  externalMarks: number | null;
  totalMarks: number | null;
  remarks: string | null;
  assignmentGrade: string;
  endTermGrade: string;
  finalGrade: string;
  gradePoint: number | null;
  status: string;
  carriedForward: boolean;
}

export interface ExcelValidationResult {
  totalRows: number;
  validRowsCount: number;
  studentCount: number;
  courseCount: number;
  missingDobCount: number;
  issues: ExcelValidationIssue[];
  isValid: boolean;
  viewType: 'MARKS' | 'GRADE_CARD';
  processedRows: ProcessedResultRow[];
}

// ── Layout analysis ────────────────────────────────────────────────

type Section = 'PUBLISH' | 'REFERENCE' | 'NONE';

interface MarkColumn {
  col: number;
  max: number;
  label: string;
}

interface ComponentDef {
  scaled: MarkColumn; // the column that adds up to the total
  raw?: MarkColumn; // the same mark on another scale (e.g. out of 100), used as a cross-check
}

interface CourseGroup {
  code: string;
  key: string;
  title: string;
  section: Section;
  startCol: number;
  endCol: number;
  assignment?: ComponentDef;
  endTerm?: ComponentDef;
  total?: MarkColumn;
  totalMax: number;
  internalOnly: boolean;
  problem?: string;
}

interface SheetLayout {
  headerRowIdx: number;
  regCol: number;
  rollCol: number;
  nameCol: number;
  dobCol: number;
  groups: CourseGroup[];
  detected: DetectedSheetMetadata;
  problems: string[];
}

const cellText = (value: any) => String(value ?? '').trim();
const squash = (value: any) => cellText(value).toLowerCase().replace(/[^a-z0-9]/g, '');
const round2 = (n: number) => Math.round(n * 100) / 100;
const approxEqual = (a: number, b: number, tolerance = 0.06) => Math.abs(a - b) <= tolerance;
const colName = (c: number) => XLSX.utils.encode_col(c);

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const MONTHS = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
];
const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

export function cleanCourseCode(raw: string): string {
  return raw.toUpperCase().replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ').trim();
}

function parseCourseHeader(text: string): { code: string; title: string; context: string } | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/^([^:]{2,30}?)\s*:\s*(.+)$/);
    if (m) {
      return {
        code: cleanCourseCode(m[1]),
        title: m[2].replace(/\s+/g, ' ').trim(),
        context: lines.slice(0, i).join(' '),
      };
    }
  }
  return null;
}

function parseMax(label: string): number | undefined {
  const m = label.match(/out\s*of\s*(\d+(?:\.\d+)?)/i) || label.match(/\(\s*(\d+(?:\.\d+)?)\s*\)/);
  return m ? parseFloat(m[1]) : undefined;
}

function sectionOf(text: string): Section {
  if (/reference/i.test(text)) return 'REFERENCE';
  if (/publication/i.test(text)) return 'PUBLISH';
  return 'NONE';
}

function detectMetadata(text: string): DetectedSheetMetadata {
  const upper = text.toUpperCase();
  const detected: DetectedSheetMetadata = { isBacklog: /BACKLOG/.test(upper) };

  const sem = upper.match(/(\d{1,2})\s*(?:ST|ND|RD|TH)\s+SEM/);
  if (sem) detected.semester = ROMAN[parseInt(sem[1], 10) - 1];

  const exam = upper.match(new RegExp(`(${MONTHS.join('|')})\\s+(\\d{4})\\s+EXAM`));
  if (exam) detected.examSession = `${titleCase(exam[1])} ${exam[2]}`;

  const batchLine = text.split(/\r?\n/).find((l) => /\bBATCH\b/i.test(l));
  if (batchLine) {
    const b = batchLine.toUpperCase().match(new RegExp(`(${MONTHS.join('|')})\\s+(\\d{4})\\s+BATCH`));
    if (b) detected.batch = `${titleCase(b[1])} ${b[2]}`;
    const prog = batchLine.split(/\s+-\s+/)[0]?.trim();
    if (prog && !/BATCH/i.test(prog)) detected.programmeTitle = prog;
  }
  return detected;
}

function locateHeaderRow(matrix: any[][]) {
  for (let r = 0; r < Math.min(matrix.length, 15); r++) {
    const row = matrix[r] || [];
    const regCol = row.findIndex((v) => /enrollment|registration|regdno|regno/.test(squash(v)));
    if (regCol === -1) continue;
    const find = (test: (s: string) => boolean) => row.findIndex((v, i) => i !== regCol && test(squash(v)));
    return {
      headerRowIdx: r,
      regCol,
      rollCol: find((s) => s.startsWith('roll')),
      nameCol: find((s) => s.includes('name') && !s.includes('course')),
      dobCol: find((s) => s === 'dob' || s.includes('dateofbirth') || s.includes('birth')),
    };
  }
  return null;
}

function resolveComponents(group: CourseGroup, labels: Array<{ col: number; label: string }>) {
  let assgMarker: number | undefined;
  let endMarker: number | undefined;
  const marks: MarkColumn[] = [];

  for (const { col, label } of labels) {
    const l = label.toLowerCase();
    if (/yes\s*\/\s*no/.test(l)) {
      if (/assign/.test(l)) assgMarker = col;
      else if (/end|appear|exam/.test(l)) endMarker = col;
      continue;
    }
    const max = parseMax(label);
    if (/total/.test(l)) {
      if (max === undefined) {
        group.problem = `Total column "${label}" does not say what it is out of.`;
        return;
      }
      group.total = { col, max, label };
    } else if (max !== undefined) {
      marks.push({ col, max, label });
    }
  }

  if (!group.total) {
    if (marks.length === 1) {
      // Internal-only course such as "UHPC 101 : HAPPINESS CONNECT"
      group.internalOnly = true;
      group.assignment = { scaled: marks[0] };
      group.totalMax = marks[0].max;
      return;
    }
    group.problem = 'No "Total Out of ..." column found.';
    return;
  }
  group.totalMax = group.total.max;
  const before = marks.filter((m) => m.col < group.total!.col);

  let assgParts: MarkColumn[] = [];
  let endParts: MarkColumn[] = [];
  if (assgMarker !== undefined && endMarker !== undefined) {
    assgParts = before.filter((m) => m.col > assgMarker! && m.col < endMarker!);
    endParts = before.filter((m) => m.col > endMarker!);
  } else {
    // No Yes/No columns: split where the last assignment column + last end-term column add up to the total
    for (let k = 1; k < before.length; k++) {
      const a = before.slice(0, k);
      const e = before.slice(k);
      if (approxEqual(a[a.length - 1].max + e[e.length - 1].max, group.totalMax, 0.001)) {
        assgParts = a;
        endParts = e;
        break;
      }
    }
  }

  const aLast = assgParts[assgParts.length - 1];
  const eLast = endParts[endParts.length - 1];
  if (!aLast || !eLast || !approxEqual(aLast.max + eLast.max, group.totalMax, 0.001)) {
    group.problem = `Cannot tell which columns hold the assignment and end-term marks (they must add up to the total out of ${group.totalMax}).`;
    return;
  }
  group.assignment = { scaled: aLast, raw: assgParts.length > 1 ? assgParts[0] : undefined };
  group.endTerm = { scaled: eLast, raw: endParts.length > 1 ? endParts[0] : undefined };
}

function analyseLayout(matrix: any[][]): SheetLayout | null {
  const located = locateHeaderRow(matrix);
  if (!located) return null;
  const { headerRowIdx, regCol, rollCol, nameCol, dobCol } = located;
  const problems: string[] = [];
  if (nameCol === -1) problems.push('No "Name of the Student" column found.');

  const idEnd = Math.max(regCol, rollCol, nameCol, dobCol);
  const headerRow = matrix[headerRowIdx] || [];
  const courseRow = headerRowIdx > 0 ? matrix[headerRowIdx - 1] || [] : [];
  const width = matrix.slice(0, headerRowIdx + 1).reduce((w, r) => Math.max(w, (r || []).length), 0);

  // Banner rows above the course row mark the reference / publication blocks in backlog sheets
  const sectionText: string[] = Array(width).fill('');
  for (let r = 0; r < headerRowIdx - 1; r++) {
    let carry = '';
    for (let c = idEnd + 1; c < width; c++) {
      const t = cellText(matrix[r]?.[c]);
      if (t) carry = t;
      sectionText[c] += ` ${carry}`;
    }
  }

  const groups: CourseGroup[] = [];
  let current: { text: string; start: number; end: number } | null = null;
  const spans: Array<{ text: string; start: number; end: number }> = [];
  for (let c = idEnd + 1; c < width; c++) {
    const t = cellText(courseRow[c]);
    if (t && (!current || t !== current.text)) {
      if (current) spans.push(current);
      current = { text: t, start: c, end: c };
    } else if (current) {
      current.end = c;
    }
  }
  if (current) spans.push(current);

  for (const span of spans) {
    const parsed = parseCourseHeader(span.text);
    if (!parsed) {
      problems.push(`Column ${colName(span.start)}: cannot read a course code from "${span.text.replace(/\s+/g, ' ')}". Use "CODE : Title".`);
      continue;
    }
    const group: CourseGroup = {
      code: parsed.code,
      key: parsed.code.replace(/[^A-Z0-9]/g, ''),
      title: parsed.title,
      section: sectionOf(`${sectionText[span.start]} ${parsed.context}`),
      startCol: span.start,
      endCol: span.end,
      totalMax: 0,
      internalOnly: false,
    };
    const labels: Array<{ col: number; label: string }> = [];
    for (let c = span.start; c <= span.end; c++) {
      const label = cellText(headerRow[c]).replace(/\s+/g, ' ');
      if (label) labels.push({ col: c, label });
    }
    resolveComponents(group, labels);
    groups.push(group);
  }

  if (groups.length === 0) problems.push('No course columns found. The row above the student column headers must hold "CODE : Course Title" for each course.');

  const titleText = matrix
    .slice(0, headerRowIdx)
    .map((r) => (r || []).slice(0, idEnd + 1).map(cellText).join('\n'))
    .join('\n');
  const publishContext = groups.filter((g) => g.section !== 'REFERENCE').map((g) => cellText(courseRow[g.startCol])).join('\n');
  const detected = detectMetadata(`${titleText}\n${publishContext}`);
  const titleOnly = detectMetadata(titleText);
  // The title block names the programme and batch; course headers can name an older exam (reference block)
  if (titleOnly.examSession) detected.examSession = titleOnly.examSession;
  if (titleOnly.semester) detected.semester = titleOnly.semester;

  return { headerRowIdx, regCol, rollCol, nameCol, dobCol, groups, detected, problems };
}

/** Columns of the courses that will be published (the reference block of a backlog sheet is only read for carried marks) */
function publishGroups(layout: SheetLayout): CourseGroup[] {
  const hasPublishBlock = layout.groups.some((g) => g.section === 'PUBLISH');
  return layout.groups.filter((g) => (hasPublishBlock ? g.section === 'PUBLISH' : g.section !== 'REFERENCE'));
}

// ── Workbook loading ───────────────────────────────────────────────

function readMatrix(buffer: Buffer, filename: string, sheetName?: string) {
  const isText = /\.(csv|txt)$/i.test(filename);
  // For CSV keep every value as text so registration numbers keep their leading zeros
  const workbook = XLSX.read(buffer, { type: 'buffer', raw: isText, dense: true });
  const sheetNames = workbook.SheetNames;
  const selectedSheet = sheetName && sheetNames.includes(sheetName) ? sheetName : sheetNames[0];
  const rawMatrix = XLSX.utils.sheet_to_json<any[]>(workbook.Sheets[selectedSheet], {
    header: 1,
    defval: '',
    raw: true,
    blankrows: true,
  });
  return { sheetNames, selectedSheet, rawMatrix };
}

export function inspectSpreadsheet(buffer: Buffer, filename: string, sheetName?: string): MultiCourseInspectionResult {
  const { sheetNames, selectedSheet, rawMatrix } = readMatrix(buffer, filename, sheetName);
  const layout = rawMatrix.length ? analyseLayout(rawMatrix) : null;

  const base = {
    filename,
    sheetNames,
    selectedSheet,
    totalRows: rawMatrix.length,
    rawMatrix,
  };

  if (!layout) {
    return {
      ...base,
      isMultiCourseLayout: false,
      studentRowsCount: 0,
      detectedCourses: [],
      studentMetaCols: { regNumberCol: '', rollNumberCol: '', studentNameCol: '', dobCol: '' },
      headers: [],
      detected: { isBacklog: false },
      layoutProblems: ['No "Enrollment No. / Registration No." column found in the first 15 rows. Is this a COE marks sheet?'],
    };
  }

  const headerRow = rawMatrix[layout.headerRowIdx] || [];
  const headers = headerRow.map((cell: any, idx: number) => cellText(cell) || `Column ${colName(idx)}`);
  const describe = (m?: MarkColumn) => (m ? `${colName(m.col)} (${m.label})` : undefined);
  const groups = publishGroups(layout);

  const detectedCourses: DetectedCourseMapping[] = groups.map((g) => ({
    courseCode: g.code,
    courseTitle: g.title,
    credits: 4,
    assignmentCol: g.internalOnly ? describe(g.assignment?.scaled) + ' — internal only' : describe(g.assignment?.scaled),
    endTermCol: describe(g.endTerm?.scaled),
    totalCol: describe(g.total),
    status: g.problem ? 'WARNING' : 'READY',
    note: g.problem,
    maxInternal: g.assignment?.scaled.max ?? 0,
    maxExternal: g.endTerm?.scaled.max ?? 0,
    maxTotal: g.totalMax,
    internalOnly: g.internalOnly,
  }));

  const studentRowsCount = rawMatrix
    .slice(layout.headerRowIdx + 1)
    .filter((r) => cellText(r?.[layout.regCol]) || cellText(r?.[layout.nameCol])).length;

  return {
    ...base,
    isMultiCourseLayout: groups.length > 0,
    studentRowsCount,
    detectedCourses,
    studentMetaCols: {
      regNumberCol: headers[layout.regCol] || '',
      rollNumberCol: layout.rollCol >= 0 ? headers[layout.rollCol] : '',
      studentNameCol: layout.nameCol >= 0 ? headers[layout.nameCol] : '',
      dobCol: layout.dobCol >= 0 ? headers[layout.dobCol] : '',
    },
    headers,
    detected: layout.detected,
    layoutProblems: [...layout.problems, ...groups.filter((g) => g.problem).map((g) => `${g.code}: ${g.problem}`)],
  };
}

// ── Validation and grading ─────────────────────────────────────────

type Cell =
  | { kind: 'blank' }
  | { kind: 'num'; value: number }
  | { kind: 'code'; code: 'ABS' | 'NS' | 'IA' | 'RW' }
  | { kind: 'invalid'; text: string };

function readCell(value: any): Cell {
  if (value === null || value === undefined) return { kind: 'blank' };
  if (typeof value === 'number') return Number.isFinite(value) ? { kind: 'num', value } : { kind: 'invalid', text: String(value) };
  const text = String(value).trim();
  if (!text) return { kind: 'blank' };
  const u = text.toUpperCase().replace(/\.$/, '');
  // "NA"/"N/A"/"-" marks a component column that does not apply to this course
  // (e.g. a practical with no raw /100 assignment column); treat it as empty so the
  // scaled column's mark is used instead of failing the row.
  if (u === 'NA' || u === 'N/A' || u === 'N.A' || u === '-' || u === '--') return { kind: 'blank' };
  if (u === 'ABS' || u === 'AB' || u === 'ABSENT' || u === 'NO') return { kind: 'code', code: 'ABS' };
  if (u === 'NS' || u === 'IA' || u === 'RW') return { kind: 'code', code: u };
  if (u === 'ZERO' || u === 'NIL') return { kind: 'num', value: 0 };
  if (/^\d+(\.\d+)?$/.test(text)) return { kind: 'num', value: parseFloat(text) };
  return { kind: 'invalid', text };
}

interface ComponentValue {
  cell: Cell; // num (on the scaled column's scale), code, blank, or invalid
  error?: string;
}

function readComponent(def: ComponentDef, row: any[]): ComponentValue {
  const scaled = readCell(row[def.scaled.col]);
  const raw = def.raw ? readCell(row[def.raw.col]) : ({ kind: 'blank' } as Cell);

  if (scaled.kind === 'invalid') return { cell: scaled, error: `"${scaled.text}" in column ${colName(def.scaled.col)} is not a mark` };
  if (raw.kind === 'invalid') return { cell: raw, error: `"${raw.text}" in column ${colName(def.raw!.col)} is not a mark` };

  if (scaled.kind === 'num') {
    if (scaled.value < 0 || scaled.value > def.scaled.max + 1e-9) {
      return { cell: scaled, error: `${scaled.value} in column ${colName(def.scaled.col)} is outside 0–${def.scaled.max}` };
    }
    if (raw.kind === 'num' && def.raw) {
      const expected = (raw.value / def.raw.max) * def.scaled.max;
      if (!approxEqual(expected, scaled.value)) {
        return {
          cell: scaled,
          error: `${raw.value} out of ${def.raw.max} (column ${colName(def.raw.col)}) should be ${round2(expected)} out of ${def.scaled.max}, but column ${colName(def.scaled.col)} has ${scaled.value}`,
        };
      }
    }
    return { cell: scaled };
  }
  if (scaled.kind === 'code') return { cell: scaled };
  // Scaled column blank: derive it from the raw column if that has a value
  if (raw.kind === 'num' && def.raw) {
    if (raw.value < 0 || raw.value > def.raw.max + 1e-9) {
      return { cell: raw, error: `${raw.value} in column ${colName(def.raw.col)} is outside 0–${def.raw.max}` };
    }
    return { cell: { kind: 'num', value: round2((raw.value / def.raw.max) * def.scaled.max) } };
  }
  if (raw.kind === 'code') return { cell: raw };
  return { cell: { kind: 'blank' } };
}

function groupCells(group: CourseGroup): number[] {
  return [group.assignment?.scaled, group.assignment?.raw, group.endTerm?.scaled, group.endTerm?.raw, group.total]
    .filter((m): m is MarkColumn => Boolean(m))
    .map((m) => m.col);
}

export function validateMultiCourseSpreadsheet(
  inspection: MultiCourseInspectionResult,
  metadata: {
    programmeCode: string;
    semester: string;
    academicSession: string;
    examSession: string;
    viewType: 'MARKS' | 'GRADE_CARD';
    courseCreditsMap?: Record<string, number>;
  }
): ExcelValidationResult {
  const issues: ExcelValidationIssue[] = [];
  const processedRows: ProcessedResultRow[] = [];
  // Revised passing criteria: 40% in each component, academic year 2025-26 onwards
  const componentMinimum = componentMinimumApplies(metadata.academicSession);
  const fail = (message: string): ExcelValidationResult => ({
    totalRows: 0,
    validRowsCount: 0,
    studentCount: 0,
    courseCount: 0,
    missingDobCount: 0,
    issues: [{ row: 0, field: 'file', message, severity: 'error' }],
    isValid: false,
    viewType: metadata.viewType,
    processedRows: [],
  });

  const matrix = inspection.rawMatrix;
  if (!matrix || matrix.length === 0) return fail('The spreadsheet is empty.');
  const layout = analyseLayout(matrix);
  if (!layout) return fail(inspection.layoutProblems[0] || 'Not a COE marks sheet.');

  layout.problems.forEach((message) => issues.push({ row: layout.headerRowIdx + 1, field: 'layout', message, severity: 'error' }));

  const studentRows = matrix
    .map((row, idx) => ({ row: row || [], rowNumber: idx + 1 }))
    .slice(layout.headerRowIdx + 1)
    .filter(({ row }) => cellText(row[layout.regCol]) || (layout.nameCol >= 0 && cellText(row[layout.nameCol])));

  const references = new Map(layout.groups.filter((g) => g.section === 'REFERENCE').map((g) => [g.key, g]));

  // Courses with no marks for anyone (e.g. an internal-only course not assessed this exam) are left out
  const groups = publishGroups(layout).filter((g) => {
    if (g.problem) {
      issues.push({ row: layout.headerRowIdx + 1, courseCode: g.code, field: 'layout', message: g.problem, severity: 'error' });
      return false;
    }
    const ref = references.get(g.key);
    const cols = [...groupCells(g), ...(ref && !ref.problem ? groupCells(ref) : [])];
    const used = studentRows.some(({ row }) => cols.some((c) => readCell(row[c]).kind !== 'blank'));
    if (!used) {
      issues.push({
        row: layout.headerRowIdx,
        courseCode: g.code,
        field: 'course',
        message: `${g.code} (${g.title}) has no marks for any student, so it is left out of this result.`,
        severity: 'warning',
      });
    }
    return used;
  });

  const seen = new Map<string, number>();
  const studentSet = new Set<string>();
  let missingDobCount = 0;

  for (const { row, rowNumber } of studentRows) {
    const regNumber = cellText(row[layout.regCol]);
    const studentName = layout.nameCol >= 0 ? cellText(row[layout.nameCol]).replace(/\s+/g, ' ') : '';
    const rollNumber = layout.rollCol >= 0 ? cellText(row[layout.rollCol]) || regNumber : regNumber;
    const at = { row: rowNumber, regNumber, studentName };

    if (!regNumber) {
      issues.push({ ...at, field: 'regNumber', message: 'Enrollment / Registration No. is missing.', severity: 'error' });
      continue;
    }
    if (!studentName) {
      issues.push({ ...at, field: 'studentName', message: `Student name is missing for ${regNumber}.`, severity: 'error' });
      continue;
    }
    if (seen.has(regNumber)) {
      issues.push({ ...at, field: 'regNumber', message: `${regNumber} also appears on row ${seen.get(regNumber)}. Each student must appear once.`, severity: 'error' });
      continue;
    }
    seen.set(regNumber, rowNumber);

    let dob = '';
    if (layout.dobCol >= 0) {
      const rawDob = cellText(row[layout.dobCol]);
      dob = formatDobValue(rawDob);
      if (rawDob && !isValidIsoDob(dob)) {
        issues.push({ ...at, field: 'dob', message: `Invalid Date of Birth "${rawDob}". Use DD/MM/YYYY or YYYY-MM-DD.`, severity: 'error' });
        dob = '';
      }
    }
    if (!dob) missingDobCount++;
    studentSet.add(regNumber);

    for (const g of groups) {
      const ref = references.get(g.key);
      const issue = (message: string, severity: 'error' | 'warning' = 'error') =>
        issues.push({ ...at, courseCode: g.code, field: 'marks', message: `${g.code}: ${message}`, severity });

      let assg = readComponent(g.assignment!, row);
      let end: ComponentValue | null = g.endTerm ? readComponent(g.endTerm, row) : null;
      const totalCell = g.total ? readCell(row[g.total.col]) : ({ kind: 'blank' } as Cell);
      let carried = false;

      // Backlog sheets: a blank mark in the publication block is carried from the reference block
      if (ref && !ref.problem) {
        if (assg.cell.kind === 'blank' && ref.assignment) {
          assg = readComponent(ref.assignment, row);
          carried = carried || assg.cell.kind !== 'blank';
        }
        if (end && end.cell.kind === 'blank' && ref.endTerm) {
          end = readComponent(ref.endTerm, row);
          carried = carried || end.cell.kind !== 'blank';
        }
      }

      const errors = [assg.error, end?.error].filter(Boolean) as string[];
      if (totalCell.kind === 'invalid') errors.push(`"${totalCell.text}" in column ${colName(g.total!.col)} is not a mark`);
      if (errors.length) {
        errors.forEach((e) => issue(e));
        continue;
      }

      const parts = [assg, ...(end ? [end] : [])];
      if (parts.every((p) => p.cell.kind === 'blank')) {
        issue('no marks entered. Enter ABS if the student was absent.');
        continue;
      }
      if (assg.cell.kind === 'blank') {
        issue('assignment marks are missing.');
        continue;
      }
      if (end && end.cell.kind === 'blank') {
        issue('end-term marks are missing.');
        continue;
      }
      if (carried) issue('marks missing in the publication columns were carried from the reference (previous exam) columns.', 'warning');

      const codeOf = (v: ComponentValue | null) => (v && v.cell.kind === 'code' ? v.cell.code : null);
      const numOf = (v: ComponentValue | null) => (v && v.cell.kind === 'num' ? v.cell.value : null);
      const codes = [codeOf(assg), codeOf(end), totalCell.kind === 'code' ? totalCell.code : null];

      const credits = metadata.courseCreditsMap?.[g.code] ?? 4;
      const assgNum = numOf(assg);
      const endNum = numOf(end);
      const assgMark = assgNum === null ? null : round2(assgNum);
      const endMark = endNum === null ? null : round2(endNum);
      const base = {
        rowNumber,
        regNumber,
        rollNumber,
        studentName,
        dob,
        programmeCode: metadata.programmeCode,
        courseCode: g.code,
        courseTitle: g.title,
        credits,
        internalMarks: assgMark,
        externalMarks: endMark,
        carriedForward: carried,
      };

      if (codes.includes('RW')) {
        processedRows.push({ ...base, totalMarks: null, remarks: 'RW', assignmentGrade: 'RW', endTermGrade: g.internalOnly ? '—' : 'RW', finalGrade: '', gradePoint: null, status: 'RW' });
        continue;
      }

      const componentGrade = (mark: number | null, code: string | null, max: number, missing: string) =>
        mark !== null ? gradeForPercent((mark / max) * 100).grade : code === 'IA' ? 'IA' : missing;
      const assignmentGrade = componentGrade(assgMark, codeOf(assg), g.assignment!.scaled.max, 'NS');
      const endTermGrade = g.internalOnly ? '—' : componentGrade(endMark, codeOf(end), g.endTerm!.scaled.max, 'AB');

      if (assgMark === null || (!g.internalOnly && endMark === null)) {
        // Assignment not submitted or absent in the end-term: Incomplete Assessment, no final grade
        processedRows.push({ ...base, totalMarks: null, remarks: 'IA', assignmentGrade, endTermGrade, finalGrade: '', gradePoint: null, status: 'IA' });
        continue;
      }

      const total = round2(assgMark + (endMark ?? 0));
      if (totalCell.kind === 'num' && !approxEqual(totalCell.value, total)) {
        issue(`total ${totalCell.value} (column ${colName(g.total!.col)}) does not equal assignment ${assgMark} + end-term ${endMark} = ${total}.`);
        continue;
      }
      if (total > g.totalMax + 1e-9) {
        issue(`total ${total} is more than the maximum ${g.totalMax}.`);
        continue;
      }

      const { band, failedComponents } = finalBandForCourse({
        internal: assgMark,
        external: g.internalOnly ? null : endMark,
        maxInternal: g.assignment!.scaled.max,
        maxExternal: g.endTerm?.scaled.max ?? 0,
        maxTotal: g.totalMax,
        internalOnly: g.internalOnly,
        componentMinimum,
      });
      if (failedComponents.length) {
        issue(`below 40% in ${failedComponents.join(' and ')} — graded F under the revised passing criteria (2025-26 onwards).`, 'warning');
      }
      const status = band.grade === 'F' ? 'FAIL' : 'PASS';
      processedRows.push({ ...base, totalMarks: total, remarks: status, assignmentGrade, endTermGrade, finalGrade: band.grade, gradePoint: band.gradePoint, status });
    }
  }

  if (studentSet.size === 0 && !issues.some((i) => i.severity === 'error')) {
    issues.push({ row: layout.headerRowIdx + 2, field: 'file', message: 'No student rows found below the column headers.', severity: 'error' });
  }

  return {
    totalRows: studentRows.length,
    validRowsCount: processedRows.length,
    studentCount: studentSet.size,
    courseCount: groups.length,
    missingDobCount,
    issues,
    isValid: !issues.some((i) => i.severity === 'error'),
    viewType: metadata.viewType,
    processedRows,
  };
}
