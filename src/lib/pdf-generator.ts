import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

export interface GradeCardPdfData {
  studentName: string;
  regNumber: string;
  rollNumber: string;
  programmeName: string;
  academicSession: string;
  examSession: string;
  examType: string;
  viewType?: string; // MARKS or GRADE_CARD (kept for API compat, PDF always uses official layout)
  batch: string;
  semester: string;
  sgpa: number | string | null;
  resultStatus: string;
  declarationDate: string;
  courses: Array<{
    code: string;
    title: string;
    credits: number | string;
    internalMarks?: number | null;
    externalMarks?: number | null;
    totalMarks?: number | null;
    remarks?: string;
    assignmentGrade?: string;
    endTermGrade?: string;
    finalGrade?: string;
    gradePoint?: number | string | null;
    status?: string;
  }>;
}

/*
 * Official Sri Sri University Semester Grade Card.
 *
 * Layout is reproduced from the university's official document
 * ("Grade Card Layout.pdf" / "Grade Card.docx") as the source of truth:
 *   - A4 portrait, 72pt (1 inch) margins on all sides.
 *   - Times New Roman throughout.
 *   - Single-line paragraphs.
 *   - TableGrid style tables: single 0.5pt black borders on all edges,
 *     default cell side padding 5.4pt.
 *   - Student info table: 2 columns.
 *   - Result table: 8 columns — Course Code, Course Title, Credits,
 *     Assignment Grade, End-Term Grade, Final Grade, Grade Point,
 *     Semester Result Status.
 *   - Final row: "SGPA : ..." spanning columns 1-2, "Result: ..." spanning 3-8.
 *   - Grade Scale table: 3 columns (CGPA, Symbol, Meaning), 12 rows.
 *   - Hyperlink colour #0563C1 underlined.
 *
 * Known fixes over earlier implementations:
 *   1. Dynamic info-row heights — prevents text overlap for long programme names.
 *   2. 10pt table font — prevents column header word-split and 2-page spill.
 *   3. Compact scale rows — guarantees ≤8 courses + scale fit on 1 page.
 */

// ── Page geometry ──────────────────────────────────────────────────
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 72;
const CONTENT_W = PAGE_W - MARGIN * 2; // 451.28pt

// ── Typography ─────────────────────────────────────────────────────
const FONT = 'Times-Roman';
const FONT_BOLD = 'Times-Bold';
const TITLE_SIZE = 12;          // Header titles: "Sri Sri University", "Semester Grade Card"
const INFO_LABEL_SIZE = 10.5;   // Student info labels and values
const TABLE_SIZE = 9.5;         // Course table headers + data + Grade Scale
const NOTE_SIZE = 9.5;          // Declaration date, note, verification
const LINE_H = TITLE_SIZE * 1.15;

// ── Table rendering ────────────────────────────────────────────────
const BORDER_W = 0.5;
const CELL_PAD_X = 5.4;

// Column widths in OOXML dxa — proportionally mapped to CONTENT_W
const INFO_COLS_DXA = [4815, 4201];
// Course codes such as MSY-SCT-101 need a wider first column than the sample card's MBA101
const COURSE_COLS_DXA = [1300, 1880, 840, 1150, 880, 760, 760, 1250];
const SCALE_COLS_DXA = [2146, 1502, 5395];

const COURSE_ROW_MIN_H = 20;    // min row height for course data rows
const COURSE_HDR_MIN_H = 28;    // min row height for course header (multi-line wrapping)
const SCALE_ROW_MIN_H = 13;     // compact scale rows
const INFO_ROW_MIN_H = 16;      // minimum, but dynamically expands

const HYPERLINK_COLOR = '#0563C1';

const OFFICIAL_GRADE_SCALE: Array<[string, string, string]> = [
  ['9.00 - 10.00', 'O', 'First Division with Distinction'],
  ['8.00 < 9.00', 'A+', 'First Division with Distinction'],
  ['7.00 < 8.00', 'A', 'First Division with Distinction'],
  ['6.00 < 7.00', 'B+', 'First Division'],
  ['5.50 < 6.00', 'B', 'Second Division'],
  ['5.00 < 5.50', 'C', 'Second Division'],
  ['4.00 < 5.00', 'D', 'Pass'],
  ['0 < 4.00', 'F', 'Fail'],
  ['-', 'AB', 'Absent in End-Term Examination'],
  ['-', 'NS', 'Assignment Not Submitted'],
  ['-', 'IA', 'Incomplete Assessment'],
  ['-', 'RW', 'Result Withheld'],
];

// ── Utility types ──────────────────────────────────────────────────
interface CellSpec {
  text: string;
  bold?: boolean;
  align?: 'left' | 'center';
  span?: number;
  fontSize?: number;
}

// ── Helpers ────────────────────────────────────────────────────────

function dxaToPoints(colsDxa: number[]): number[] {
  const total = colsDxa.reduce((a, b) => a + b, 0);
  return colsDxa.map((w) => (w / total) * CONTENT_W);
}

function resolveLogoPath(): string | null {
  // The logo ships in public/assets (also listed in outputFileTracingIncludes)
  const candidates = [path.join(/*turbopackIgnore: true*/ process.cwd(), 'public', 'assets', 'ssu-logo.png')];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

const ROMAN_NUMERALS = [
  'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII',
];

/** Normalises semester values ("1", "I", "Semester II", "sem 3") to Roman numerals. */
export function formatSemesterHeading(semester: string | number): string {
  const raw = String(semester ?? '').trim();
  const digits = raw.match(/\d{1,2}/);
  if (digits) {
    const n = parseInt(digits[0], 10);
    if (n >= 1 && n <= ROMAN_NUMERALS.length) return ROMAN_NUMERALS[n - 1];
  }
  const roman = raw.replace(/[^a-zA-Z]/g, '').toUpperCase();
  if (roman && ROMAN_NUMERALS.includes(roman)) return roman;
  return raw.toUpperCase();
}

/** Title-cases stored status enums (PASS -> Pass, FAIL -> Fail, PROMOTED -> Promoted). */
function formatResultStatus(status: string): string {
  const s = String(status ?? '').trim();
  if (!s) return '';
  const lower = s.toLowerCase();
  if (lower === 'pass') return 'Pass';
  if (lower === 'fail') return 'Fail';
  if (lower === 'promoted') return 'Promoted';
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

/** Renders grade points like the template (8.0 -> "8", 8.24 -> "8.24"). */
function formatGradePoint(gp: number | string | null | undefined): string {
  if (gp === undefined || gp === null || gp === '') return '';
  const num = typeof gp === 'number' ? gp : parseFloat(String(gp));
  if (isNaN(num)) return String(gp);
  return Number.isInteger(num) ? String(num) : String(num);
}

function formatSgpa(sgpa: number | string | null): string {
  // No SGPA is awarded while a course is incomplete or withheld
  if (sgpa === undefined || sgpa === null || sgpa === '') return '—';
  const num = typeof sgpa === 'number' ? sgpa : parseFloat(String(sgpa));
  if (!isNaN(num)) return num.toFixed(2);
  return String(sgpa);
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function ordinalSuffix(day: number): string {
  if (day % 100 >= 11 && day % 100 <= 13) return 'th';
  switch (day % 10) {
    case 1: return 'st';
    case 2: return 'nd';
    case 3: return 'rd';
    default: return 'th';
  }
}

interface DeclarationParts {
  day: string;
  suffix: string;
  rest: string; // " August 2026"
}

/** Parses the stored declaration date into template form ("28" + superscript "th" + " August 2026"). */
function parseDeclarationDate(raw: string): DeclarationParts | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;

  // ISO YYYY-MM-DD
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    const day = parseInt(iso[3], 10);
    const month = parseInt(iso[2], 10);
    if (month >= 1 && month <= 12) {
      return { day: String(day), suffix: ordinalSuffix(day), rest: ` ${MONTHS[month - 1]} ${iso[1]}` };
    }
  }

  // Already formatted "28th August 2026" / "10 February 2026"
  const textual = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s+(\d{4})$/);
  if (textual) {
    const day = parseInt(textual[1], 10);
    const monthName = MONTHS.find((m) => m.toLowerCase() === textual[2].toLowerCase());
    if (monthName) {
      return { day: String(day), suffix: ordinalSuffix(day), rest: ` ${monthName} ${textual[3]}` };
    }
  }

  return null;
}

// ── Table row renderer ─────────────────────────────────────────────

/**
 * Draws one bordered table row. Cells may span multiple grid columns.
 * Returns the drawn row height.
 */
function drawTableRow(
  doc: PDFKit.PDFDocument,
  opts: {
    x: number;
    y: number;
    colWidths: number[];
    cells: CellSpec[];
    minHeight: number;
    fontSize?: number;
  }
): number {
  const { x, y, colWidths, minHeight } = opts;
  const cells = opts.cells;
  const baseFontSize = opts.fontSize ?? TABLE_SIZE;

  // Resolve spans into concrete column slices.
  let cursor = 0;
  const laidOut = cells.map((cell) => {
    const span = cell.span ?? 1;
    const width = colWidths.slice(cursor, cursor + span).reduce((a, b) => a + b, 0);
    const startX = colWidths.slice(0, cursor).reduce((a, b) => a + b, 0);
    cursor += span;
    return { ...cell, span, width, startX };
  });

  // Measure wrapped content heights.
  let maxContentH = 0;
  const measured = laidOut.map((cell) => {
    const textW = cell.width - CELL_PAD_X * 2;
    const cellFontSize = cell.fontSize ?? baseFontSize;
    doc.font(cell.bold ? FONT_BOLD : FONT).fontSize(cellFontSize);
    const h = doc.heightOfString(cell.text || ' ', { width: Math.max(textW, 8) });
    maxContentH = Math.max(maxContentH, h);
    return { ...cell, contentH: h, cellFontSize };
  });

  const rowH = Math.max(minHeight, maxContentH + 3);

  const rowRight = x + colWidths.reduce((a, b) => a + b, 0);

  doc.save();
  doc.lineWidth(BORDER_W).strokeColor('#000000');

  // Horizontal rules for this row.
  doc.moveTo(x, y).lineTo(rowRight, y).stroke();
  doc.moveTo(x, y + rowH).lineTo(rowRight, y + rowH).stroke();

  for (const cell of measured) {
    const cx = x + cell.startX;
    // Vertical grid rules on both sides of every logical cell.
    doc.moveTo(cx, y).lineTo(cx, y + rowH).stroke();
    doc.moveTo(cx + cell.width, y).lineTo(cx + cell.width, y + rowH).stroke();

    // Vertically centred text.
    const textX = cx + CELL_PAD_X;
    const align = cell.align ?? 'center';
    const drawY = y + (rowH - cell.contentH) / 2;

    doc
      .font(cell.bold ? FONT_BOLD : FONT)
      .fontSize(cell.cellFontSize)
      .fillColor('#000000')
      .text(cell.text, textX, drawY, {
        width: cell.width - CELL_PAD_X * 2,
        align: align as any,
        lineBreak: true,
        lineGap: 0,
      });
  }

  doc.restore();
  return rowH;
}

function drawCenteredLine(doc: PDFKit.PDFDocument, text: string, bold = false, fontSize = TITLE_SIZE): void {
  doc
    .font(bold ? FONT_BOLD : FONT)
    .fontSize(fontSize)
    .fillColor('#000000')
    .text(text, MARGIN, doc.y, { width: CONTENT_W, align: 'center', lineGap: 0 });
  doc.x = MARGIN;
}

// ── Main Grade Card drawing routine ────────────────────────────────

/**
 * Draws one complete official Semester Grade Card, beginning at the current
 * blank page's top margin. Handles internal page breaks for long course lists
 * (the result-table header repeats after each break, rows are never split).
 */
function drawGradeCard(doc: PDFKit.PDFDocument, data: GradeCardPdfData): void {
  const bottomLimit = PAGE_H - MARGIN;

  // ------------------------------------------------------------------
  // Header: logo, university name, document title (centred, bold, 12pt)
  // ------------------------------------------------------------------
  let y = MARGIN;
  const logoPath = resolveLogoPath();
  if (logoPath) {
    const logoW = 130; // modest — does not dominate the official layout
    const logoH = (322 / 1024) * logoW; // preserve aspect ratio
    doc.image(logoPath, (PAGE_W - logoW) / 2, y - 12, { width: logoW });
    y += logoH - 6;
    doc.y = y;
  } else {
    doc.y = y;
  }
  drawCenteredLine(doc, 'Sri Sri University', true);
  drawCenteredLine(doc, 'Semester Grade Card', true);
  doc.y += 6; // blank paragraph after the title block

  // ------------------------------------------------------------------
  // Student information table (2 columns; labels bold, values regular)
  // Dynamic row heights to prevent text overlap for long programme names.
  // ------------------------------------------------------------------
  const infoCols = dxaToPoints(INFO_COLS_DXA);
  const infoFields: Array<[string, string]> = [
    ['Programme:', data.programmeName],
    ['Roll No.:', data.rollNumber],
    ['Name:', data.studentName],
    ['Regd. No.:', data.regNumber],
    ['Examination Session:', data.examSession],
    ['Academic Session:', data.academicSession],
    ['Examination Type:', data.examType],
    ['Batch:', data.batch],
  ];

  for (let r = 0; r < infoFields.length; r += 2) {
    const rowTop = doc.y;

    // Measure actual text heights for both cells in this row
    doc.font(FONT).fontSize(INFO_LABEL_SIZE);
    const leftLabel = infoFields[r][0];
    const leftValue = infoFields[r][1];
    const rightLabel = infoFields[r + 1][0];
    const rightValue = infoFields[r + 1][1];

    doc.font(FONT_BOLD);
    const leftLabelW = doc.widthOfString(leftLabel);
    const rightLabelW = doc.widthOfString(rightLabel);

    doc.font(FONT);
    const leftValueW = infoCols[0] - CELL_PAD_X * 2 - leftLabelW;
    const rightValueW = infoCols[1] - CELL_PAD_X * 2 - rightLabelW;

    const leftH = doc.heightOfString(` ${leftValue}`, { width: Math.max(leftValueW, 20) });
    const rightH = doc.heightOfString(` ${rightValue}`, { width: Math.max(rightValueW, 20) });

    const rowH = Math.max(INFO_ROW_MIN_H, leftH + 4, rightH + 4);

    doc.save();
    doc.lineWidth(BORDER_W).strokeColor('#000000');
    const col1End = MARGIN + infoCols[0];
    const rowRight = MARGIN + CONTENT_W;
    doc.moveTo(MARGIN, rowTop).lineTo(rowRight, rowTop).stroke();
    doc.moveTo(MARGIN, rowTop + rowH).lineTo(rowRight, rowTop + rowH).stroke();
    doc.moveTo(MARGIN, rowTop).lineTo(MARGIN, rowTop + rowH).stroke();
    doc.moveTo(col1End, rowTop).lineTo(col1End, rowTop + rowH).stroke();
    doc.moveTo(rowRight, rowTop).lineTo(rowRight, rowTop + rowH).stroke();

    const textY = rowTop + (rowH - leftH) / 2;
    doc.fillColor('#000000').fontSize(INFO_LABEL_SIZE);

    const drawField = (label: string, value: string, x: number, maxW: number, cellTextY: number) => {
      doc.font(FONT_BOLD);
      doc.text(label, x, cellTextY, { width: maxW, align: 'left', lineBreak: false, lineGap: 0 });
      const labelW = doc.widthOfString(label);
      doc.font(FONT);
      doc.text(` ${value}`, x + labelW, cellTextY, {
        width: Math.max(maxW - labelW, 8),
        align: 'left',
        lineBreak: true,
        lineGap: 0,
      });
    };

    const leftTextY = rowTop + (rowH - leftH) / 2;
    const rightTextY = rowTop + (rowH - rightH) / 2;

    drawField(infoFields[r][0], infoFields[r][1], MARGIN + CELL_PAD_X, infoCols[0] - CELL_PAD_X * 2, leftTextY);
    drawField(infoFields[r + 1][0], infoFields[r + 1][1], col1End + CELL_PAD_X, infoCols[1] - CELL_PAD_X * 2, rightTextY);
    doc.restore();

    doc.y = rowTop + rowH;
  }

  doc.y += LINE_H * 0.6; // space between info table and semester heading

  // ------------------------------------------------------------------
  // Semester – N heading (centred, bold)
  // ------------------------------------------------------------------
  drawCenteredLine(doc, `Semester \u2013 ${formatSemesterHeading(data.semester)}`, true);
  doc.y += 2;

  // ------------------------------------------------------------------
  // Course result table (8 columns; header repeats across page breaks)
  // ------------------------------------------------------------------
  const courseCols = dxaToPoints(COURSE_COLS_DXA);
  const headerCells: CellSpec[] = [
    { text: 'Course Code', bold: true },
    { text: 'Course Title', bold: true },
    { text: 'Credits', bold: true },
    { text: 'Assignment Grade', bold: true },
    { text: 'End-Term Grade', bold: true },
    { text: 'Final Grade', bold: true },
    { text: 'Grade Point', bold: true },
    { text: 'Semester Result Status', bold: true },
  ];

  let ty = doc.y;
  ty += drawTableRow(doc, { x: MARGIN, y: ty, colWidths: courseCols, cells: headerCells, minHeight: COURSE_HDR_MIN_H });

  const measureCourseRowHeight = (course: GradeCardPdfData['courses'][number]): number => {
    const titleW = courseCols[1] - CELL_PAD_X * 2;
    doc.font(FONT).fontSize(TABLE_SIZE);
    const titleH = doc.heightOfString(String(course.title ?? ' '), { width: Math.max(titleW, 8) });
    return Math.max(COURSE_ROW_MIN_H, titleH + 3);
  };

  for (const course of data.courses) {
    const projectedH = measureCourseRowHeight(course);
    if (ty + projectedH > bottomLimit) {
      doc.addPage();
      ty = MARGIN;
      ty += drawTableRow(doc, { x: MARGIN, y: ty, colWidths: courseCols, cells: headerCells, minHeight: COURSE_HDR_MIN_H });
    }

    const cells: CellSpec[] = [
      { text: String(course.code ?? ''), align: 'center' },
      { text: String(course.title ?? ''), align: 'left' },
      { text: String(course.credits ?? ''), align: 'center' },
      { text: String(course.assignmentGrade ?? ''), align: 'center' },
      { text: String(course.endTermGrade ?? ''), align: 'center' },
      { text: String(course.finalGrade ?? ''), align: 'center' },
      { text: formatGradePoint(course.gradePoint), align: 'center' },
      { text: String(course.status ?? '').toUpperCase(), align: 'center' },
    ];
    ty += drawTableRow(doc, { x: MARGIN, y: ty, colWidths: courseCols, cells, minHeight: COURSE_ROW_MIN_H });
  }

  // SGPA / Result summary row (spans 2 + 6 columns).
  const sgpaCells: CellSpec[] = [
    { text: `SGPA : ${formatSgpa(data.sgpa)}`, align: 'center', span: 2 },
    { text: `Result: ${formatResultStatus(data.resultStatus)}`, align: 'center', span: 6 },
  ];
  if (ty + COURSE_ROW_MIN_H > bottomLimit) {
    doc.addPage();
    ty = MARGIN;
    ty += drawTableRow(doc, { x: MARGIN, y: ty, colWidths: courseCols, cells: headerCells, minHeight: COURSE_HDR_MIN_H });
  }
  ty += drawTableRow(doc, { x: MARGIN, y: ty, colWidths: courseCols, cells: sgpaCells, minHeight: COURSE_ROW_MIN_H });

  doc.y = ty + LINE_H * 0.6;

  // ------------------------------------------------------------------
  // Result Declaration Date (bold label; superscripted day ordinal)
  // ------------------------------------------------------------------
  if (doc.y + LINE_H > bottomLimit) {
    doc.addPage();
    doc.y = MARGIN;
  }

  const declRaw = String(data.declarationDate ?? '').trim();
  const declParts = parseDeclarationDate(declRaw);
  const declY = doc.y;

  doc.fillColor('#000000').fontSize(NOTE_SIZE);
  doc.font(FONT_BOLD).text('Result Declaration Date:', MARGIN, declY, {
    width: CONTENT_W,
    align: 'left',
    lineBreak: false,
    lineGap: 0,
  });
  const declLabelW = doc.widthOfString('Result Declaration Date:');
  let runX = MARGIN + declLabelW;

  if (declParts) {
    doc.font(FONT).text(` ${declParts.day}`, runX, declY, { lineBreak: false, lineGap: 0 });
    runX += doc.widthOfString(` ${declParts.day}`);
    // Superscripted ordinal (docx vertAlign=superscript).
    doc.fontSize(NOTE_SIZE * 0.65);
    doc.text(declParts.suffix, runX, declY - 3, { lineBreak: false, lineGap: 0 });
    runX += doc.widthOfString(declParts.suffix);
    doc.fontSize(NOTE_SIZE);
    doc.text(declParts.rest, runX, declY, { lineBreak: false, lineGap: 0 });
  } else if (declRaw) {
    doc.font(FONT).text(` ${declRaw}`, runX, declY, {
      width: CONTENT_W - declLabelW,
      lineBreak: false,
      ellipsis: true,
      lineGap: 0,
    });
  }
  doc.y = declY + LINE_H;

  // ------------------------------------------------------------------
  // Official note ("Note:" bold + regular sentence, exact wording)
  // ------------------------------------------------------------------
  const noteText =
    " This is a computer-generated Grade Card and is valid without a physical signature. Grades are awarded in accordance with the University's Examination Regulations.";
  doc.font(FONT).fontSize(NOTE_SIZE);
  const noteFullW = CONTENT_W;
  const noteHeight = doc.heightOfString(`Note:${noteText}`, { width: noteFullW });
  if (doc.y + noteHeight > bottomLimit) {
    doc.addPage();
    doc.y = MARGIN;
  }
  const noteY = doc.y;
  doc.font(FONT_BOLD).fillColor('#000000');
  doc.text('Note:', MARGIN, noteY, { lineBreak: false, lineGap: 0 });
  const noteLabelW = doc.widthOfString('Note:');
  doc.font(FONT);
  doc.text(noteText, MARGIN + noteLabelW, noteY, {
    width: CONTENT_W - noteLabelW,
    align: 'left',
    lineGap: 0,
  });
  doc.y = noteY + noteHeight + 2;

  // ------------------------------------------------------------------
  // Grade Scale (centred bold heading + 3-column table, regular weight)
  // ------------------------------------------------------------------
  doc.y += 4;
  const scaleTableNeeded = LINE_H + 13 * SCALE_ROW_MIN_H + LINE_H;
  if (doc.y + scaleTableNeeded > bottomLimit) {
    doc.addPage();
    doc.y = MARGIN;
  }
  drawCenteredLine(doc, 'Grade Scale', true, NOTE_SIZE);
  doc.y += 2;

  const scaleCols = dxaToPoints(SCALE_COLS_DXA);
  const scaleHeaderCells: CellSpec[] = [
    { text: 'CGPA', align: 'center' },
    { text: 'Symbol', align: 'center' },
    { text: 'Meaning', align: 'center' },
  ];

  let sy = doc.y;
  sy += drawTableRow(doc, { x: MARGIN, y: sy, colWidths: scaleCols, cells: scaleHeaderCells, minHeight: SCALE_ROW_MIN_H });

  for (const [range, symbol, meaning] of OFFICIAL_GRADE_SCALE) {
    if (sy + SCALE_ROW_MIN_H > bottomLimit) {
      doc.addPage();
      sy = MARGIN;
      sy += drawTableRow(doc, { x: MARGIN, y: sy, colWidths: scaleCols, cells: scaleHeaderCells, minHeight: SCALE_ROW_MIN_H });
    }
    sy += drawTableRow(doc, {
      x: MARGIN,
      y: sy,
      colWidths: scaleCols,
      cells: [
        { text: range.trim(), align: 'center' },
        { text: symbol, align: 'center' },
        { text: meaning, align: 'left' },
      ],
      minHeight: SCALE_ROW_MIN_H,
    });
  }
  doc.y = sy + LINE_H * 0.5;

  // ------------------------------------------------------------------
  // Verification line with clickable official hyperlink
  // ------------------------------------------------------------------
  if (doc.y + LINE_H > bottomLimit) {
    doc.addPage();
    doc.y = MARGIN;
  }
  const VERIFY_URL = 'https://cdoe.srisriuniversity.edu.in';
  doc
    .font(FONT)
    .fontSize(NOTE_SIZE)
    .fillColor('#000000')
    .text('For verification, please visit: ', MARGIN, doc.y, {
      width: CONTENT_W,
      align: 'left',
      lineGap: 0,
      continued: true,
    })
    .fillColor(HYPERLINK_COLOR)
    .text(VERIFY_URL, {
      link: VERIFY_URL,
      underline: true,
      lineGap: 0,
      continued: true,
    })
    .fillColor('#000000')
    .text(' or contact CDOE, SSU.', { lineGap: 0 });
  doc.x = MARGIN;
}

// ── Document lifecycle helpers ─────────────────────────────────────

function openDoc(outputPath: string): { doc: PDFKit.PDFDocument; writeStream: fs.WriteStream } {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
    autoFirstPage: true,
    info: {
      Title: 'Semester Grade Card',
      Author: 'Sri Sri University',
      Subject: 'Semester Grade Card',
    },
  });
  const writeStream = fs.createWriteStream(outputPath);
  doc.pipe(writeStream);
  return { doc, writeStream };
}

async function closeDoc(writeStream: fs.WriteStream, doc: PDFKit.PDFDocument): Promise<void> {
  return new Promise((resolve, reject) => {
    doc.end();
    writeStream.on('finish', () => resolve());
    writeStream.on('error', reject);
  });
}

// ── Public API ─────────────────────────────────────────────────────

/**
 * Generates the official Sri Sri University Semester Grade Card PDF
 * (single semester, exactly as the official document).
 */
export async function generateGradeCardPdf(
  data: GradeCardPdfData,
  outputPath: string
): Promise<string> {
  const { doc, writeStream } = openDoc(outputPath);
  drawGradeCard(doc, data);
  await closeDoc(writeStream, doc);
  return outputPath;
}

/**
 * Generates one PDF containing multiple official single-semester Grade Cards,
 * one semester per page (official format preserved on every page).
 */
export async function generateMultiSemesterGradeCardPdf(
  semesters: GradeCardPdfData[],
  outputPath: string
): Promise<string> {
  const ordered = [...semesters].sort(
    (a, b) => romanIndex(a.semester) - romanIndex(b.semester)
  );
  const { doc, writeStream } = openDoc(outputPath);
  ordered.forEach((data, idx) => {
    if (idx > 0) doc.addPage();
    doc.y = MARGIN;
    drawGradeCard(doc, data);
  });
  await closeDoc(writeStream, doc);
  return outputPath;
}

function romanIndex(semester: string | number): number {
  const heading = formatSemesterHeading(String(semester));
  const idx = ROMAN_NUMERALS.indexOf(heading);
  return idx >= 0 ? idx : 99;
}

/** Builds the professional download filename: SSU_Grade_Card_{reg}_Semester_{sem}.pdf */
export function buildGradeCardFilename(regNumber: string, semester: string): string {
  const sanitize = (v: string) =>
    String(v || '')
      .trim()
      .replace(/[^A-Za-z0-9_-]+/g, '')
      .slice(0, 64);
  const reg = sanitize(regNumber) || 'Student';
  const sem = sanitize(formatSemesterHeading(semester)) || 'Result';
  return `SSU_Grade_Card_${reg}_Semester_${sem}.pdf`;
}
