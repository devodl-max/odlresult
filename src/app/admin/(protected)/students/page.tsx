import React from 'react';
import { db } from '@/lib/db';
import { formatSgpa } from '@/lib/grading';
import { DobUpload } from './DobUpload';
import { StudentBulkUpload } from './StudentBulkUpload';
import { StudentsManager, StudentRow } from './StudentsManager';

export const dynamic = 'force-dynamic';

export default async function AdminStudentsPage() {
  const students = await db.student.findMany({
    orderBy: { regNumber: 'asc' },
    include: {
      programme: true,
      semesterResults: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
  });

  const missingDob = students.filter((s) => !s.dob).length;

  const rows: StudentRow[] = students.map((s) => {
    const res = s.semesterResults[0];
    return {
      id: s.id,
      regNumber: s.regNumber,
      rollNumber: s.rollNumber,
      name: s.name,
      dob: s.dob || '',
      programmeCode: s.programme.code,
      sgpa: res ? formatSgpa(res.sgpa) : 'N/A',
      status: res ? res.status : 'NO RESULT',
      resultId: res ? res.id : null,
    };
  });

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <span className="text-xs font-bold uppercase tracking-wider text-ssu-gold">STUDENT RECORDS</span>
        <h1 className="text-2xl font-serif font-bold text-ssu-navy mt-0.5">Students & Examination Results</h1>
        <p className="text-xs text-slate-500 font-sans">
          Inspect student profiles, edit details, download the database, SGPA ratings, publication status, and pre-generated Grade Card PDFs
        </p>
      </div>

      <DobUpload missingCount={missingDob} />
      <StudentBulkUpload />

      <StudentsManager students={rows} />
    </div>
  );
}
