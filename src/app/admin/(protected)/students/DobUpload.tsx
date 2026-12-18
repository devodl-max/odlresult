'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, Loader2, Upload } from 'lucide-react';

interface DobReport {
  applied: boolean;
  matched: number;
  changed: number;
  replacingExisting: number;
  unknown: string[];
  unknownCount: number;
  invalid: Array<{ row: number; regNumber: string; value: string }>;
  invalidCount: number;
}

export function DobUpload({ missingCount }: { missingCount: number }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<DobReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async (apply: boolean, chosen: File | null = file) => {
    if (!chosen) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', chosen);
      form.append('apply', String(apply));
      const res = await fetch('/api/admin/students/dob', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Upload failed');
      setReport(data);
      if (apply) router.refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif font-bold text-lg text-ssu-navy flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-ssu-gold" /> Upload Dates of Birth
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
            Students log in with their registration number and date of birth. The COE marks sheets do not include DOBs, so upload
            a sheet with an <strong>Enrollment No. / Registration No.</strong> column and a <strong>Date of Birth</strong> column
            (DD/MM/YYYY) after importing marks.
          </p>
        </div>
        <span
          className={`text-xs font-bold px-3 py-1.5 rounded-full border shrink-0 ${
            missingCount ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          {missingCount ? `${missingCount} student(s) without DOB` : 'All students have a DOB'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-4 py-2.5 rounded-lg border border-slate-300 cursor-pointer">
          <Upload className="w-4 h-4" />
          {file ? file.name : 'Choose .xlsx / .csv'}
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] || null;
              setFile(f);
              setReport(null);
              if (f) send(false, f);
            }}
          />
        </label>
        <a href="/templates/SSU_Student_Details_Template.xlsx" download className="text-xs font-bold text-ssu-navy underline">
          Download student details template (.xlsx)
        </a>
        {busy && <Loader2 className="w-4 h-4 animate-spin text-ssu-navy" />}
      </div>

      {error && <p className="text-xs font-bold text-rose-700">{error}</p>}

      {report && (
        <div className="text-xs space-y-2 bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p>
            <strong>{report.matched}</strong> student(s) found · <strong>{report.changed}</strong> DOB(s) {report.applied ? 'updated' : 'will change'}
            {report.replacingExisting > 0 && (
              <span className="text-amber-700"> (including {report.replacingExisting} that already had a different DOB)</span>
            )}
          </p>
          {report.unknownCount > 0 && (
            <p className="text-amber-800">
              {report.unknownCount} registration number(s) are not in the system yet (import their marks first): {report.unknown.join(', ')}
              {report.unknownCount > report.unknown.length ? ' …' : ''}
            </p>
          )}
          {report.invalidCount > 0 && (
            <p className="text-rose-800">
              {report.invalidCount} row(s) skipped for a missing registration number or invalid date:{' '}
              {report.invalid.map((r) => `row ${r.row} (${r.value || 'blank'})`).join(', ')}
            </p>
          )}
          {!report.applied && report.changed > 0 && (
            <button
              onClick={() => send(true)}
              disabled={busy}
              className="bg-ssu-navy text-white font-bold px-4 py-2 rounded-lg mt-1"
            >
              Save {report.changed} date(s) of birth
            </button>
          )}
        </div>
      )}
    </div>
  );
}
