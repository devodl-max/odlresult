import React from 'react';
import { db } from '@/lib/db';
import { UploadResultsCallout } from '@/components/admin/UploadResultsCallout';
import {
  Archive,
  Calendar,
  CheckCircle2,
  PlusCircle,
  Layers,
  Sparkles,
  Users,
  Eye,
  ShieldCheck,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AdminResultArchivePage() {
  const programmes = await db.programme.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { code: 'asc' },
  });

  // Fetch all ResultBatches
  const allBatches = await db.resultBatch.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      programme: true,
      semesterResults: {
        include: { student: true },
      },
    },
  });

  // Group batches by Examination Session
  const sessionMap = new Map<
    string,
    {
      examSession: string;
      academicSession: string;
      batches: typeof allBatches;
      totalResults: number;
      publishedAt: Date | null;
      status: string;
    }
  >();

  allBatches.forEach((b) => {
    const key = b.examinationSession;
    if (!sessionMap.has(key)) {
      sessionMap.set(key, {
        examSession: b.examinationSession,
        academicSession: b.academicSession,
        batches: [],
        totalResults: 0,
        publishedAt: b.publishedAt,
        status: b.status,
      });
    }
    const entry = sessionMap.get(key)!;
    entry.batches.push(b);
    entry.totalResults += b.semesterResults.length;
  });

  const archiveSessionsList = Array.from(sessionMap.values());

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#603020] uppercase tracking-wider mb-1">
            <Archive className="w-4 h-4" />
            Admin Module 2
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900">
            Result Archive Management
          </h1>
          <p className="text-xs text-slate-500">
            Manage historical examination publications, archive records, and publication lifecycles.
          </p>
        </div>

        <a
          href="/admin/results/upload"
          className="inline-flex items-center gap-2 bg-[#603020] hover:bg-[#4A2518] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-md transition-all"
        >
          <PlusCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
          Add Examination Result
        </a>
      </div>

      {/* CSV Template Downloader Box */}
      <UploadResultsCallout />

      {/* ────────────────────────────────────────────────────────── */}
      {/* SECTION 1: HISTORICAL ARCHIVE EXAMINATIONS LIST            */}
      {/* ────────────────────────────────────────────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif font-bold text-lg text-slate-900">
            ARCHIVED EXAMINATION PUBLICATIONS
          </h2>
          <span className="text-xs text-slate-500">
            {archiveSessionsList.length} Historical {archiveSessionsList.length === 1 ? 'Session' : 'Sessions'}
          </span>
        </div>

        {archiveSessionsList.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {archiveSessionsList.map((item) => (
              <div
                key={item.examSession}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between space-y-4 hover:border-[#603020]/40 transition-all"
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      Academic Session: {item.academicSession}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                        item.status === 'PUBLISHED'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-amber-50 text-amber-800 border-amber-300'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <h3 className="font-serif font-bold text-xl text-slate-900">
                    {item.examSession} Examination
                  </h3>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div>
                      <span className="text-slate-500 block">Total Batches:</span>
                      <strong className="text-slate-900 font-mono font-bold">{item.batches.length}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Published Records:</span>
                      <strong className="text-[#603020] font-mono font-bold">{item.totalResults}</strong>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
                  <span className="text-slate-500">
                    Published: {item.publishedAt ? new Date(item.publishedAt).toLocaleDateString('en-GB') : '28/08/2026'}
                  </span>

                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Live in Archive
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
            <Archive className="w-10 h-10 text-slate-400 mx-auto" />
            <h3 className="font-serif font-bold text-lg text-slate-800">No Archive Records</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Use the wizard below to add historical examination publications to the archive.
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
