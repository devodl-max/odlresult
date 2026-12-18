import React from 'react';
import { formatGradePoint } from '@/lib/grading';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getStudentSession } from '@/lib/student-auth';
import { db } from '@/lib/db';
import { StudentNav } from '@/components/StudentNav';
import { StudentInfo } from '@/components/StudentInfo';
import { DownloadResultButton } from '@/components/DownloadResultButton';
import { ArrowLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function StudentLatestResultPage() {
  const session = await getStudentSession();

  if (!session) {
    redirect('/student/login');
  }

  const student = await db.student.findUnique({
    where: { id: session.studentId },
    include: {
      programme: true,
      semesterResults: {
        where: { status: 'PUBLISHED' },
        orderBy: { createdAt: 'desc' },
        include: {
          courseResults: {
            include: { course: true },
            orderBy: { course: { code: 'asc' } },
          },
          resultBatch: true,
        },
      },
    },
  });

  if (!student || !student.semesterResults || student.semesterResults.length === 0) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] flex flex-col font-sans">
        <StudentNav student={{ name: session.name, regNumber: session.regNumber }} />
        <main className="flex-1 max-w-4xl mx-auto w-full px-4 py-16 text-center space-y-4">
          <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <h2 className="text-2xl font-serif font-bold text-[#603020]">No Published Result Found</h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Your examination results have not been published yet. Please check back after official announcement.
            </p>
            <Link
              href="/student/dashboard"
              className="inline-flex items-center gap-2 bg-[#603020] text-white text-xs font-bold px-5 py-2.5 rounded-lg shadow-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              Return to Dashboard
            </Link>
          </div>
        </main>
      </div>
    );
  }

  // Identify the Latest Examination Session
  const latestResult = student.semesterResults[0];
  const latestExamSession = latestResult.examSession;

  // Filter all semester results belonging to this latest examination (handles multi-semesters!)
  const latestSemesterResults = student.semesterResults
    .filter((r) => r.examSession === latestExamSession)
    .sort((a, b) => a.semester.localeCompare(b.semester, undefined, { numeric: true }));

  return (
    <div className="min-h-screen bg-[#F8F8F8] flex flex-col font-sans">
      <StudentNav
        student={{
          name: student.name,
          regNumber: student.regNumber,
          programmeName: student.programme.name,
        }}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Top Header Breadcrumb */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3">
            <Link
              href="/student/dashboard"
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-[#603020] transition-colors"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#603020]">
                CDOE Sri Sri University
              </span>
              <h1 className="text-xl sm:text-2xl font-serif font-bold text-slate-900">
                Latest Result
              </h1>
            </div>
          </div>
        </div>

        {/* Student Meta Details (Examination Type & Session excluded from UI) */}
        <StudentInfo
          studentName={student.name}
          regNumber={student.regNumber}
          rollNumber={student.rollNumber}
          programmeName={student.programme.name}
          batch={student.batch}
          semester={latestSemesterResults.map((r) => r.semester).join(', ')}
        />

        {/* Multi-Semester Course Results */}
        {latestSemesterResults.map((semResult) => {
          const isMarksView = semResult.viewType === 'MARKS';

          return (
            <div
              key={semResult.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6 sm:p-8 space-y-4"
            >
              {/* Clean Semester Header */}
              <div className="border-b border-slate-200 pb-3">
                <h3 className="font-serif font-bold text-xl sm:text-2xl text-slate-900">
                  Semester – {semResult.semester}
                </h3>
              </div>

              {/* Course Performance Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse min-w-[700px]">
                  <thead>
                    <tr className="bg-[#603020] text-white text-xs font-semibold uppercase tracking-wider">
                      <th className="py-3.5 px-4 border-b border-[#D4AF37]">Course Code</th>
                      <th className="py-3.5 px-4 border-b border-[#D4AF37]">Course Title</th>
                      <th className="py-3.5 px-4 border-b border-[#D4AF37] text-center">Credits</th>
                      {isMarksView ? (
                        <>
                          <th className="py-3.5 px-4 border-b border-[#D4AF37] text-center">Internal</th>
                          <th className="py-3.5 px-4 border-b border-[#D4AF37] text-center">External</th>
                          <th className="py-3.5 px-4 border-b border-[#D4AF37] text-center">Total Marks</th>
                          <th className="py-3.5 px-4 border-b border-[#D4AF37] text-center">Final Grade</th>
                          <th className="py-3.5 px-4 border-b border-[#D4AF37] text-center">Grade Point</th>
                          <th className="py-3.5 px-4 border-b border-[#D4AF37] text-center">Status</th>
                        </>
                      ) : (
                        <>
                          <th className="py-3.5 px-4 border-b border-[#D4AF37] text-center">Assignment Grade</th>
                          <th className="py-3.5 px-4 border-b border-[#D4AF37] text-center">End-Term Grade</th>
                          <th className="py-3.5 px-4 border-b border-[#D4AF37] text-center">Final Grade</th>
                          <th className="py-3.5 px-4 border-b border-[#D4AF37] text-center">Grade Point</th>
                          <th className="py-3.5 px-4 border-b border-[#D4AF37] text-center">Status</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-800 font-sans">
                    {semResult.courseResults.map((c, idx) => (
                      <tr key={c.id} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                        <td className="py-3.5 px-4 font-mono font-semibold text-[#603020]">{c.course.code}</td>
                        <td className="py-3.5 px-4 font-medium">{c.course.title}</td>
                        <td className="py-3.5 px-4 text-center font-mono">{c.credits ?? c.course.credits}</td>
                        {isMarksView ? (
                          <>
                            <td className="py-3.5 px-4 text-center font-mono">{c.internalMarks ?? '—'}</td>
                            <td className="py-3.5 px-4 text-center font-mono">{c.externalMarks ?? '—'}</td>
                            <td className="py-3.5 px-4 text-center font-mono font-bold">{c.totalMarks ?? '—'}</td>
                            <td className="py-3.5 px-4 text-center font-bold text-[#603020]">{c.finalGrade}</td>
                            <td className="py-3.5 px-4 text-center font-mono">{formatGradePoint(c.gradePoint)}</td>
                            <td className="py-3.5 px-4 text-center">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded text-xs font-bold ${
                                  c.status.toUpperCase() === 'PASS'
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : 'bg-rose-100 text-rose-800 border border-rose-300'
                                }`}
                              >
                                {c.status}
                              </span>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-3.5 px-4 text-center font-medium">{c.assignmentGrade}</td>
                            <td className="py-3.5 px-4 text-center font-medium">{c.endTermGrade}</td>
                            <td className="py-3.5 px-4 text-center font-bold text-[#603020]">{c.finalGrade}</td>
                            <td className="py-3.5 px-4 text-center font-mono">{formatGradePoint(c.gradePoint)}</td>
                            <td className="py-3.5 px-4 text-center">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded text-xs font-bold ${
                                  c.status.toUpperCase() === 'PASS'
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : 'bg-rose-100 text-rose-800 border border-rose-300'
                                }`}
                              >
                                {c.status}
                              </span>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}

        {/* Clean [ Download Result ] Button Component */}
        <DownloadResultButton />
      </main>
    </div>
  );
}
