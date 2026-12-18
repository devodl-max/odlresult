import React from 'react';
import { db } from '@/lib/db';
import { Settings as SettingsIcon, ShieldCheck, Database, Calendar, Lock, AlertTriangle } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const retentionYears = process.env.RESULT_RETENTION_YEARS || '2';

  const [totalStudents, totalBatches, totalResults, totalAudits] = await Promise.all([
    db.student.count(),
    db.resultBatch.count(),
    db.semesterResult.count(),
    db.auditLog.count(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#603020] uppercase tracking-wider mb-1">
            <SettingsIcon className="w-4 h-4" />
            System Configuration
          </div>
          <h1 className="text-2xl font-serif font-bold text-slate-900">
            Platform & Retention Settings
          </h1>
          <p className="text-xs text-slate-500">
            CDOE Sri Sri University Official Result Platform Configuration
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 2-Year Standard Retention Policy Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
            <div className="w-10 h-10 rounded-xl bg-[#603020]/10 text-[#603020] flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-slate-900">
                Data Retention Policy
              </h3>
              <p className="text-xs text-slate-500">
                Configured standard examination lifecycle
              </p>
            </div>
          </div>

          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            <div className="flex justify-between items-center text-sm">
              <span className="text-slate-600 font-medium">Standard Retention Scope:</span>
              <strong className="text-[#603020] font-bold text-base font-mono">
                {retentionYears} Years
              </strong>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Standard platform result retention is configured for <strong>{retentionYears} years</strong> under the standard scope. Automatic deletion without administrative authorization is strictly disabled.
            </p>

            <div className="flex items-start gap-2 bg-amber-50 p-3 rounded-lg border border-amber-200 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>Retention Guard:</strong> All cleanup actions require elevated super-admin privileges and generate permanent audit logs before executing.
              </div>
            </div>
          </div>
        </div>

        {/* Database & System Health */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
            <div className="w-10 h-10 rounded-xl bg-[#603020]/10 text-[#603020] flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-slate-900">
                Database Records Overview
              </h3>
              <p className="text-xs text-slate-500">
                Live transactional store statistics
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <span className="text-slate-500 block">Enrolled Students</span>
              <strong className="text-lg text-slate-900 font-mono font-bold">{totalStudents}</strong>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <span className="text-slate-500 block">Result Batches</span>
              <strong className="text-lg text-slate-900 font-mono font-bold">{totalBatches}</strong>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <span className="text-slate-500 block">Published Results</span>
              <strong className="text-lg text-[#603020] font-mono font-bold">{totalResults}</strong>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <span className="text-slate-500 block">Audit Log Entries</span>
              <strong className="text-lg text-slate-900 font-mono font-bold">{totalAudits}</strong>
            </div>
          </div>
        </div>

        {/* Security & Cryptographic Settings */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 md:col-span-2">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-slate-900">
                Security & Defense Systems
              </h3>
              <p className="text-xs text-slate-500">
                Active protections across authentication and Grade Card endpoints
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200 text-emerald-900">
              <span className="font-bold block mb-1">Student Data Isolation</span>
              Server-side JWT claims guarantee students can only access their own results and grade cards.
            </div>

            <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200 text-emerald-900">
              <span className="font-bold block mb-1">Strict RBAC</span>
              All `/admin` pages and API routes enforce authenticated `ADMIN` / `SUPER_ADMIN` sessions.
            </div>

            <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200 text-emerald-900">
              <span className="font-bold block mb-1">CSPT & Path Sanitization</span>
              Protection against encoded path traversal (`%2e%2e`, `%2f`) and open redirects.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
