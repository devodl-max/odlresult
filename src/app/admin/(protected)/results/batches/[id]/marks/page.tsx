import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Download } from 'lucide-react';
import { db } from '@/lib/db';
import { componentMinimumApplies, formatSgpa } from '@/lib/grading';
import { courseMaxes } from '@/lib/course-maxes';
import { MarksEditor, EditorStudent } from './MarksEditor';

export const dynamic = 'force-dynamic';

export default async function BatchMarksPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const batch = await db.resultBatch.findUnique({
    where: { id },
    include: {
      programme: true,
      semesterResults: {
        orderBy: { student: { regNumber: 'asc' } },
        include: {
          student: true,
          courseResults: { orderBy: { course: { code: 'asc' } }, include: { course: true } },
        },
      },
    },
  });

  if (!batch) notFound();

  const students: EditorStudent[] = batch.semesterResults.map((sr) => ({
    semesterResultId: sr.id,
    regNumber: sr.student.regNumber,
    name: sr.student.name,
    sgpa: formatSgpa(sr.sgpa),
    resultStatus: sr.resultStatus,
    courses: sr.courseResults.map((cr) => {
      const m = courseMaxes(cr.course.code);
      return {
        courseResultId: cr.id,
        code: cr.course.code,
        title: cr.course.title,
        internal: cr.internalMarks ?? null,
        external: cr.externalMarks ?? null,
        maxInternal: m.maxInternal,
        maxExternal: m.maxExternal,
        internalOnly: m.internalOnly,
        rw: cr.status === 'RW',
        totalMarks: cr.totalMarks ?? null,
        finalGrade: cr.finalGrade || '',
        status: cr.status,
      };
    }),
  }));

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <Link href="/admin/results/batches" className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-ssu-navy mb-2">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to batches
        </Link>
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-ssu-gold">EDIT MARKS</span>
            <h1 className="text-2xl font-serif font-bold text-ssu-navy mt-0.5">
              {batch.programme.code} · Semester {batch.semester}
            </h1>
            <p className="text-xs text-slate-500 font-sans">
              {batch.examinationSession} · {batch.academicSession} · {batch.semesterResults.length} students ·{' '}
              <span className={`font-bold ${batch.status === 'PUBLISHED' ? 'text-emerald-700' : 'text-amber-700'}`}>{batch.status}</span>
            </p>
          </div>
          <a
            href={`/api/admin/export/marks?batchId=${batch.id}`}
            className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-ssu-navy font-semibold text-xs px-4 py-2.5 rounded-lg shadow border border-slate-300 shrink-0"
          >
            <Download className="w-4 h-4 text-ssu-gold" /> Download marks
          </a>
        </div>
        <p className="text-xs text-slate-500 mt-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
          Editing a student&apos;s marks recomputes their grades, grade points, SGPA and result automatically. Grade Card PDFs
          regenerate on next download. Changes apply to this batch whether it is a draft or already published.{' '}
          {componentMinimumApplies(batch.academicSession)
            ? 'Revised passing criteria apply (2025-26 onwards): a course is F if Internal Assessment or End Semester marks are below 40%, even when the total is 40% or more.'
            : 'This batch is from before 2025-26, so only the overall 40% pass mark applies.'}
        </p>
      </div>

      <MarksEditor students={students} />
    </div>
  );
}
