import React from 'react';
import Link from 'next/link';
import { db } from '@/lib/db';
import {
  FileText,
  Archive,
  GraduationCap,
  ArrowRight,
  Upload,
  PlusCircle,
  Eye,
  CheckCircle2,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  // Fetch latest publication batch
  const latestBatch = await db.resultBatch.findFirst({
    where: { status: 'PUBLISHED' },
    orderBy: { createdAt: 'desc' },
    include: {
      programme: true,
      semesterResults: {
        include: { student: true },
      },
    },
  });

  // Fetch all distinct published exam sessions for Archive
  const allPublishedBatches = await db.resultBatch.findMany({
    where: { status: 'PUBLISHED' },
    orderBy: { createdAt: 'desc' },
  });

  const distinctSessions = Array.from(
    new Set(allPublishedBatches.map((b) => b.examinationSession))
  );

  // Derive status for all six semesters (1 to 6)
  const semesterDefs = [
    { num: '1', roman: 'I', label: 'Semester 1' },
    { num: '2', roman: 'II', label: 'Semester 2' },
    { num: '3', roman: 'III', label: 'Semester 3' },
    { num: '4', roman: 'IV', label: 'Semester 4' },
    { num: '5', roman: 'V', label: 'Semester 5' },
    { num: '6', roman: 'VI', label: 'Semester 6' },
  ];

  const allPublishedSemesterResults = await db.semesterResult.findMany({
    where: { status: 'PUBLISHED' },
    select: { semester: true, examSession: true, declarationDate: true },
  });

  const semesterStatusOverview = semesterDefs.map((def) => {
    const matching = allPublishedSemesterResults.find((r) => {
      const clean = r.semester.trim().toUpperCase();
      return clean === def.num || clean === def.roman || clean === `SEMESTER ${def.num}`;
    });

    return {
      ...def,
      isPublished: Boolean(matching),
      latestExam: matching?.examSession || null,
      declarationDate: matching?.declarationDate || null,
    };
  });

  const totalPublishedSemesters = semesterStatusOverview.filter((s) => s.isPublished).length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-48 h-48 bg-[#603020]/5 rounded-full blur-2xl pointer-events-none"></div>

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#603020]/10 text-[#603020] text-xs font-bold uppercase tracking-wider mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              CDOE Sri Sri University Results Administration
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900">
              Welcome, Admin
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Manage, import, validate, and publish official university examination results.
            </p>
          </div>

          {/* Quick Actions Panel */}
          <div className="flex flex-wrap gap-2.5 w-full md:w-auto">
            <Link
              href="/admin/results/latest"
              className="inline-flex items-center gap-2 bg-[#603020] hover:bg-[#4A2518] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-md transition-all"
            >
              <Upload className="w-3.5 h-3.5 text-[#D4AF37]" />
              Publish Latest Result
            </Link>

            <Link
              href="/admin/results/archive"
              className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-[#603020] border border-[#603020] text-xs font-bold px-4 py-2.5 rounded-xl shadow-sm transition-all"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Add Archive Result
            </Link>

            <Link
              href="/admin/results/semester-status"
              className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-4 py-2.5 rounded-xl transition-all"
            >
              <Eye className="w-3.5 h-3.5 text-slate-600" />
              View Semester Status
            </Link>
          </div>
        </div>
      </div>

      {/* RESULT MANAGEMENT (Three Core Modules) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif font-bold text-xl text-slate-900">
            RESULT MANAGEMENT
          </h2>
          <span className="text-xs text-slate-500">
            Three Core Publishing Services
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Module 1: LATEST RESULT */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between space-y-5 hover:border-[#603020]/40 transition-all group">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#603020]/10 text-[#603020] flex items-center justify-center group-hover:scale-105 transition-transform">
                <FileText className="w-6 h-6" />
              </div>

              <div>
                <span className="text-[11px] font-bold text-[#603020] uppercase tracking-wider">
                  Module 1
                </span>
                <h3 className="text-xl font-serif font-bold text-slate-900">Latest Result</h3>
              </div>

              {latestBatch ? (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Current Publication:</span>
                    <strong className="text-slate-900 font-semibold">{latestBatch.examinationSession}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Academic Session:</span>
                    <span className="font-mono text-slate-800">{latestBatch.academicSession}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                    <span className="text-slate-500">Status:</span>
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3" />
                      PUBLISHED
                    </span>
                  </div>
                </div>
              ) : (
                <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 text-xs text-amber-800">
                  No active published latest examination.
                </div>
              )}
            </div>

            <Link
              href="/admin/results/latest"
              className="inline-flex items-center justify-center gap-2 w-full bg-[#603020] hover:bg-[#4A2518] text-white font-semibold text-xs py-3 px-4 rounded-xl shadow-md hover:shadow-lg transition-all"
            >
              Manage Latest Result
              <ArrowRight className="w-4 h-4 text-[#D4AF37]" />
            </Link>
          </div>

          {/* Module 2: RESULT ARCHIVE */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between space-y-5 hover:border-[#603020]/40 transition-all group">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#603020]/10 text-[#603020] flex items-center justify-center group-hover:scale-105 transition-transform">
                <Archive className="w-6 h-6" />
              </div>

              <div>
                <span className="text-[11px] font-bold text-[#603020] uppercase tracking-wider">
                  Module 2
                </span>
                <h3 className="text-xl font-serif font-bold text-slate-900">Result Archive</h3>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Archived Examinations:</span>
                  <strong className="text-base text-slate-900 font-mono font-bold">
                    {distinctSessions.length}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Total Batches:</span>
                  <span className="font-mono text-slate-800">{allPublishedBatches.length}</span>
                </div>
                <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                  Manage previous examination sessions and historical records.
                </p>
              </div>
            </div>

            <Link
              href="/admin/results/archive"
              className="inline-flex items-center justify-center gap-2 w-full bg-white hover:bg-slate-50 text-[#603020] border-2 border-[#603020] font-semibold text-xs py-2.5 px-4 rounded-xl shadow-sm transition-all"
            >
              Manage Archive
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Module 3: SEMESTER RESULT STATUS */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between space-y-5 hover:border-[#603020]/40 transition-all">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#603020]/10 text-[#603020] flex items-center justify-center">
                <GraduationCap className="w-6 h-6" />
              </div>

              <div>
                <span className="text-[11px] font-bold text-[#603020] uppercase tracking-wider">
                  Module 3
                </span>
                <h3 className="text-xl font-serif font-bold text-slate-900">Semester Result Status</h3>
              </div>

              {/* 6-Semester Status Mini Checklist */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1.5">
                <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                  {semesterStatusOverview.map((s) => (
                    <div key={s.num} className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-600 font-medium">Sem {s.roman}:</span>
                      <span
                        className={`font-semibold ${
                          s.isPublished ? 'text-emerald-700 font-bold' : 'text-slate-400'
                        }`}
                      >
                        {s.isPublished ? '✓ Published' : '— Pending'}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="pt-1.5 border-t border-slate-200 flex justify-between text-[11px]">
                  <span className="text-slate-500">Published Ratio:</span>
                  <strong className="text-[#603020]">
                    {totalPublishedSemesters} of 6 Semesters
                  </strong>
                </div>
              </div>
            </div>

            <Link
              href="/admin/results/semester-status"
              className="inline-flex items-center justify-center gap-2 w-full text-xs font-semibold text-[#603020] hover:underline pt-2"
            >
              Manage Semester Status →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
