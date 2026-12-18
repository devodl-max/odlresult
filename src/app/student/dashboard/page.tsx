import React from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getStudentSession } from '@/lib/student-auth';
import { db } from '@/lib/db';
import { StudentNav } from '@/components/StudentNav';
import {
  FileText,
  Archive,
  GraduationCap,
  ArrowRight,
  Calendar,
  Sparkles,
  Lock,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function StudentDashboardPage() {
  const session = await getStudentSession();

  if (!session) {
    redirect('/student/login');
  }

  // Fetch full student record with all published semester results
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
          },
          resultBatch: true,
        },
      },
    },
  });

  if (!student) {
    redirect('/student/login');
  }

  const publishedResults = student.semesterResults || [];

  // Determine latest publication examination
  const latestResult = publishedResults.length > 0 ? publishedResults[0] : null;

  // Group all results for the latest exam session / publication
  const latestExamSession = latestResult ? latestResult.examSession : null;
  const latestExamResults = latestExamSession
    ? publishedResults.filter((r) => r.examSession === latestExamSession)
    : [];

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
        {/* Student Welcome Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-48 h-48 bg-[#603020]/5 rounded-full blur-2xl pointer-events-none"></div>

          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#603020]/10 text-[#603020] text-xs font-bold uppercase tracking-wider mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                CDOE Sri Sri University Examination Record
              </div>
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900">
                Welcome, {student.name}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Official Result Portal & Examination Verification System
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 w-full md:w-auto bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500 block">Roll Number</span>
                <strong className="text-slate-900 font-mono text-sm">{student.rollNumber}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Programme</span>
                <strong className="text-slate-900">{student.programme.code}</strong>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <span className="text-slate-500 block">Academic Batch</span>
                <strong className="text-slate-900">{student.batch || 'Jan 2026'}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* 3 Core Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: LATEST RESULT — ACTIVE */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between space-y-5 hover:border-[#603020]/40 transition-all group">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#603020]/10 text-[#603020] flex items-center justify-center group-hover:scale-105 transition-transform">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-serif font-bold text-slate-900">Latest Result</h2>
              </div>
              {latestResult ? (
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs space-y-2">
                  <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                    <Calendar className="w-3.5 h-3.5 text-[#603020]" />
                    <span className="font-semibold text-slate-900">{latestResult.examSession}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-200">
                    <span className="text-slate-500">Semesters Published:</span>
                    <strong className="text-[#603020] font-semibold">
                      {latestExamResults.map((r) => `Semester ${r.semester}`).join(' + ') || `Semester ${latestResult.semester}`}
                    </strong>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  No examination results have been published yet for your account.
                </p>
              )}
            </div>

            <Link
              href="/student/latest-result"
              className="inline-flex items-center justify-center gap-2 w-full bg-[#603020] hover:bg-[#4A2518] text-white font-semibold text-sm py-3 px-4 rounded-xl shadow-md hover:shadow-lg transition-all"
            >
              View Latest Result
              <ArrowRight className="w-4 h-4 text-[#D4AF37]" />
            </Link>
          </div>

          {/* Card 2: RESULT ARCHIVE — INACTIVE / COMING SOON */}
          <div className="bg-slate-50/70 rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between space-y-5 opacity-75 cursor-not-allowed">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-slate-200/80 text-slate-500 flex items-center justify-center">
                <Archive className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-serif font-bold text-slate-700">Result Archive</h2>
                  <span className="inline-flex items-center gap-1 bg-amber-100/80 text-amber-800 border border-amber-300/60 text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                    <Lock className="w-2.5 h-2.5" />
                    Coming Soon
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Previous examination results
                </p>
              </div>
              <div className="bg-slate-100 p-3.5 rounded-xl border border-slate-200/60 text-xs text-slate-500 text-center italic">
                Archived result services are currently inactive.
              </div>
            </div>

            <button
              disabled
              className="inline-flex items-center justify-center gap-2 w-full bg-slate-200 text-slate-500 font-semibold text-sm py-2.5 px-4 rounded-xl cursor-not-allowed"
            >
              [ Inactive ]
            </button>
          </div>

          {/* Card 3: SEMESTER RESULT STATUS — INACTIVE / COMING SOON */}
          <div className="bg-slate-50/70 rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between space-y-5 opacity-75 cursor-not-allowed">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-slate-200/80 text-slate-500 flex items-center justify-center">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-serif font-bold text-slate-700">Semester Result Status</h2>
                  <span className="inline-flex items-center gap-1 bg-amber-100/80 text-amber-800 border border-amber-300/60 text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                    <Lock className="w-2.5 h-2.5" />
                    Coming Soon
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  View semester-wise status
                </p>
              </div>
              <div className="bg-slate-100 p-3.5 rounded-xl border border-slate-200/60 text-xs text-slate-500 text-center italic">
                Semester status tracking is currently inactive.
              </div>
            </div>

            <button
              disabled
              className="inline-flex items-center justify-center gap-2 w-full bg-slate-200 text-slate-500 font-semibold text-sm py-2.5 px-4 rounded-xl cursor-not-allowed"
            >
              [ Inactive ]
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
