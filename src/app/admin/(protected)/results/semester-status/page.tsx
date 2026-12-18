import React from 'react';
import { formatSgpa } from '@/lib/grading';
import Link from 'next/link';
import { db } from '@/lib/db';
import { UploadResultsCallout } from '@/components/admin/UploadResultsCallout';
import {
  GraduationCap,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Layers,
  Sparkles,
  Users,
  Eye,
  BookOpen,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AdminSemesterStatusPage({
  searchParams,
}: {
  searchParams?: Promise<{ sem?: string }>;
}) {
  const query = (await searchParams) ?? {};
  const semesterDefs = [
    { num: '1', roman: 'I', label: 'Semester 1' },
    { num: '2', roman: 'II', label: 'Semester 2' },
    { num: '3', roman: 'III', label: 'Semester 3' },
    { num: '4', roman: 'IV', label: 'Semester 4' },
    { num: '5', roman: 'V', label: 'Semester 5' },
    { num: '6', roman: 'VI', label: 'Semester 6' },
  ];

  // Fetch all published semester results with student and course results
  const allResults = await db.semesterResult.findMany({
    where: { status: 'PUBLISHED' },
    include: {
      student: {
        include: { programme: true },
      },
      courseResults: {
        include: { course: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Calculate status for each of the 6 semesters
  const semesterAnalysis = semesterDefs.map((def) => {
    const matchingResults = allResults.filter((r) => {
      const clean = r.semester.trim().toUpperCase();
      return clean === def.num || clean === def.roman || clean === `SEMESTER ${def.num}`;
    });

    const isPublished = matchingResults.length > 0;
    const latestExam = matchingResults[0]?.examSession || null;
    const declarationDate = matchingResults[0]?.declarationDate || null;
    const studentCount = new Set(matchingResults.map((r) => r.studentId)).size;

    return {
      ...def,
      isPublished,
      latestExam,
      declarationDate,
      studentCount,
      results: matchingResults,
    };
  });

  // Selected semester to inspect detailed records (defaults to '1')
  const selectedSemNum = query.sem || '1';
  const activeSemester =
    semesterAnalysis.find((s) => s.num === selectedSemNum) || semesterAnalysis[0];

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#603020] uppercase tracking-wider mb-1">
            <GraduationCap className="w-4 h-4" />
            Admin Module 3
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900">
            Semester Result Status
          </h1>
          <p className="text-xs text-slate-500">
            Automated publication tracking and records inspection across all six standard academic semesters.
          </p>
        </div>

        <div className="text-xs bg-[#603020]/10 text-[#603020] px-3.5 py-2 rounded-xl border border-[#603020]/20 font-bold">
          {semesterAnalysis.filter((s) => s.isPublished).length} of 6 Semesters Published
        </div>
      </div>

      {/* CSV Template Downloader Box */}
      <UploadResultsCallout />

      {/* ────────────────────────────────────────────────────────── */}
      {/* 6 SEMESTERS STATUS GRID                                    */}
      {/* ────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
        {semesterAnalysis.map((sem) => {
          const isSelected = sem.num === activeSemester.num;

          return (
            <div
              key={sem.num}
              className={`bg-white rounded-2xl p-6 shadow-sm border transition-all flex flex-col justify-between space-y-4 ${
                isSelected
                  ? 'border-[#603020] ring-2 ring-[#603020]/20'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-[#603020] uppercase tracking-wider">
                    Semester – {sem.roman}
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                      sem.isPublished
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    {sem.isPublished ? '✓ Published' : 'Not Published'}
                  </span>
                </div>

                <h3 className="font-serif font-bold text-xl text-slate-900">
                  {sem.label}
                </h3>

                {sem.isPublished ? (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1 text-slate-700">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Latest Exam:</span>
                      <strong className="text-slate-900">{sem.latestExam}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Published Records:</span>
                      <strong className="text-[#603020] font-mono font-bold">{sem.results.length}</strong>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">
                    No results currently published for this semester.
                  </p>
                )}
              </div>

              <Link
                href={`/admin/results/semester-status?sem=${sem.num}`}
                className={`inline-flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 px-3 rounded-xl transition-all ${
                  isSelected
                    ? 'bg-[#603020] text-white shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                {isSelected ? 'Currently Viewing Records' : 'Inspect Records'}
              </Link>
            </div>
          );
        })}
      </div>

      {/* ────────────────────────────────────────────────────────── */}
      {/* DETAILED RECORDS FOR SELECTED SEMESTER                     */}
      {/* ────────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-200 pb-4">
          <div>
            <span className="text-xs font-bold text-[#603020] uppercase tracking-wider block">
              UNDERLYING RESULT DATA
            </span>
            <h3 className="font-serif font-bold text-2xl text-slate-900 mt-0.5">
              {activeSemester.label} (Semester – {activeSemester.roman})
            </h3>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-500">
              Total Published Records: <strong className="text-slate-900 font-mono font-bold">{activeSemester.results.length}</strong>
            </span>
          </div>
        </div>

        {activeSemester.isPublished && activeSemester.results.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-[#603020] text-white uppercase text-[11px]">
                  <th className="py-3 px-3">Reg. Number</th>
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">Programme</th>
                  <th className="py-3 px-3">Examination Session</th>
                  <th className="py-3 px-3 text-center">Courses</th>
                  <th className="py-3 px-3 text-center">SGPA</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-center">Grade Card</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {activeSemester.results.map((res, idx) => (
                  <tr key={res.id} className={idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}>
                    <td className="py-3 px-3 font-mono font-bold text-[#603020]">{res.student.regNumber}</td>
                    <td className="py-3 px-3 font-semibold text-slate-900">{res.student.name}</td>
                    <td className="py-3 px-3 text-slate-600">{res.student.programme.code}</td>
                    <td className="py-3 px-3 text-slate-600">{res.examSession}</td>
                    <td className="py-3 px-3 text-center font-mono font-bold">{res.courseResults.length}</td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-[#603020]">
                      {formatSgpa(res.sgpa)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-block px-2 py-0.5 rounded font-bold text-[10px] ${
                          res.resultStatus.toUpperCase() === 'PASS'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {res.resultStatus}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <Link
                        href={`/api/result/grade-card/${res.id}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-[#603020] hover:underline font-semibold text-[11px]"
                      >
                        Download PDF
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-8 space-y-2">
            <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
            <h4 className="font-serif font-bold text-slate-800">
              No Published Records for {activeSemester.label}
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Results for this semester have not yet been imported or published.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
