import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession, isAdminRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { CsvResultRow } from '@/lib/csv-parser';
import { checkImportPreconditions, importResultBatch, ImportStudentRecord } from '@/lib/result-import';
import { logAudit } from '@/lib/audit';
import path from 'path';

interface BatchGroup {
  programmeCode: string;
  semester: string;
  academicSession: string;
  examSession: string;
  declarationDate: string;
  students: Map<string, ImportStudentRecord>;
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session || !isAdminRole(session.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { filename: rawFilename, rows } = (await req.json()) as {
      filename: string;
      rows: CsvResultRow[];
    };

    if (!rows || !Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: 'No valid rows to import' }, { status: 400 });
    }

    // Sanitize user provided filename to prevent path traversal
    const filename = path.basename(rawFilename || 'import.csv');

    // One result batch per programme + semester + exam, so each can be reviewed and published on its own
    const groups = new Map<string, BatchGroup>();
    for (const r of rows) {
      const key = [r.programmeCode, r.semester, r.academicSession, r.examSession].join('|');
      let group = groups.get(key);
      if (!group) {
        group = {
          programmeCode: r.programmeCode,
          semester: r.semester,
          academicSession: r.academicSession,
          examSession: r.examSession,
          declarationDate: r.declarationDate,
          students: new Map(),
        };
        groups.set(key, group);
      }
      let student = group.students.get(r.regNumber);
      if (!student) {
        student = { regNumber: r.regNumber, rollNumber: r.rollNumber, studentName: r.studentName, dob: r.dob, courses: [] };
        group.students.set(r.regNumber, student);
      }
      student.courses.push({
        courseCode: r.courseCode,
        courseTitle: r.courseTitle,
        credits: r.credits,
        assignmentGrade: r.assignmentGrade,
        endTermGrade: r.endTermGrade,
        finalGrade: r.finalGrade,
        gradePoint: r.gradePoint,
        status: r.resultStatus,
      });
    }

    // Check every group before writing anything
    for (const group of groups.values()) {
      const students = Array.from(group.students.values());
      const pre = await checkImportPreconditions(students, group.semester, group.academicSession);
      if (pre.newStudentsMissingDob.length) {
        return NextResponse.json(
          { error: `New students without a Date of Birth: ${pre.newStudentsMissingDob.slice(0, 5).join(', ')}` },
          { status: 400 }
        );
      }
      if (pre.conflictingResults > 0) {
        return NextResponse.json(
          {
            error: `${pre.conflictingResults} student(s) already have ${group.programmeCode} Semester ${group.semester} (${group.academicSession}) results. Use Results → Upload to overwrite them.`,
          },
          { status: 409 }
        );
      }
    }

    const batchIds: string[] = [];
    let importedStudentsCount = 0;
    for (const group of groups.values()) {
      const students = Array.from(group.students.values());
      const result = await importResultBatch(
        students,
        {
          programmeCode: group.programmeCode,
          department: 'Academic Department',
          semester: group.semester,
          academicSession: group.academicSession,
          examSession: group.examSession,
          examType: 'REGULAR',
          viewType: 'GRADE_CARD',
          batch: group.academicSession,
          sourceFile: filename,
          uploadedBy: session.email,
          declarationDate: group.declarationDate,
        },
        { overwrite: false }
      );
      batchIds.push(result.batchId);
      importedStudentsCount += result.studentsCount;
    }

    const importRecord = await db.resultImport.create({
      data: {
        filename,
        totalRows: rows.length,
        validRows: rows.length,
        errorCount: 0,
        status: 'DRAFT',
        importedBy: session.email,
      },
    });

    await logAudit({
      adminId: session.id,
      action: 'CSV_IMPORT_DRAFT',
      resource: 'RESULTS',
      details: `Imported ${rows.length} rows (${importedStudentsCount} students) in DRAFT state from ${filename} into batch(es) ${batchIds.join(', ')}`,
    });

    return NextResponse.json({
      success: true,
      data: {
        importId: importRecord.id,
        batchIds,
        studentsCount: importedStudentsCount,
        rowsCount: rows.length,
        status: 'DRAFT',
      },
    });
  } catch (error) {
    console.error('Import processing failed:', error);
    return NextResponse.json({ error: 'Failed to process CSV import' }, { status: 500 });
  }
}
