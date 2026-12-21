'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Database, Loader2, Upload, AlertTriangle } from 'lucide-react';

interface FieldChange {
  regNumber: string;
  field: 'name' | 'roll' | 'dob';
  from: string;
  to: string;
}

interface BulkReport {
  applied: boolean;
  matched: number;
  changedStudents: number;
  changes: FieldChange[];
  changeCount: number;
  unknown: string[];
  unknownCount: number;
  invalid: Array<{ row: number; regNumber: string; reason: string }>;
  invalidCount: number;
  rollErrors: string[];
}

const fieldLabel: Record<FieldChange['field'], string> = { name: 'Name', roll: 'Roll No.', dob: 'DOB' };

export function StudentBulkUpload() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<BulkReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async (apply: boolean, chosen: File | null = file) => {
    if (!chosen) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', chosen);
      form.append('apply', String(apply));
      const res = await fetch('/api/admin/students/bulk', { method: 'POST', body: form });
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
      <div>
        <h2 className="font-serif font-bold text-lg text-ssu-navy flex items-center gap-2">
          <Database className="w-5 h-5 text-ssu-gold" /> Bulk-update student details
        </h2>
        <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
          Download the student database above, edit the <strong>Name</strong>, <strong>Roll No.</strong> or{' '}
          <strong>Date of Birth</strong> columns, then re-upload here. Rows are matched on the enrollment number;
          a preview of every change is shown before anything is saved. Programme and batch are not changed here.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-4 py-2.5 rounded-lg border border-slate-300 cursor-pointer">
          <Upload className="w-4 h-4" />
          {file ? file.name : 'Choose edited .xlsx / .csv'}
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
        {busy && <Loader2 className="w-4 h-4 animate-spin text-ssu-navy" />}
      </div>

      {error && <p className="text-xs font-bold text-rose-700">{error}</p>}

      {report && (
        <div className="text-xs space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p>
            <strong>{report.matched}</strong> student(s) matched · <strong>{report.changeCount}</strong> field change(s) across{' '}
            <strong>{report.changedStudents}</strong> student(s) {report.applied ? 'applied' : 'to apply'}
          </p>

          {report.changeCount > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2 bg-amber-100 text-amber-900 font-bold">
                <AlertTriangle className="w-4 h-4" /> The following details will be overwritten
              </div>
              <div className="max-h-64 overflow-auto">
                <table className="w-full text-left">
                  <thead className="text-slate-500 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-1.5">Reg No.</th>
                      <th className="px-3 py-1.5">Field</th>
                      <th className="px-3 py-1.5">Current</th>
                      <th className="px-3 py-1.5">New</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-100">
                    {report.changes.map((c, i) => (
                      <tr key={i}>
                        <td className="px-3 py-1.5 font-mono font-bold text-ssu-navy">{c.regNumber}</td>
                        <td className="px-3 py-1.5 font-semibold">{fieldLabel[c.field]}</td>
                        <td className="px-3 py-1.5 text-rose-700 line-through">{c.from}</td>
                        <td className="px-3 py-1.5 text-emerald-800 font-bold">{c.to}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {report.rollErrors.length > 0 && (
            <div className="text-rose-800">
              {report.rollErrors.map((e, i) => (
                <p key={i}>⚠ {e}</p>
              ))}
            </div>
          )}

          {report.unknownCount > 0 && (
            <p className="text-amber-800">
              {report.unknownCount} enrollment number(s) are not in the system: {report.unknown.join(', ')}
              {report.unknownCount > report.unknown.length ? ' …' : ''}
            </p>
          )}
          {report.invalidCount > 0 && (
            <p className="text-rose-800">
              {report.invalidCount} row(s) had an invalid value:{' '}
              {report.invalid.map((r) => `row ${r.row} (${r.regNumber}: ${r.reason})`).join(', ')}
            </p>
          )}

          {!report.applied && report.changeCount > 0 && report.rollErrors.length === 0 && (
            <button
              onClick={() => send(true)}
              disabled={busy}
              className="inline-flex items-center gap-2 bg-ssu-navy text-white font-bold px-4 py-2 rounded-lg mt-1 disabled:opacity-60"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} Apply {report.changeCount} change(s) to {report.changedStudents} student(s)
            </button>
          )}
          {!report.applied && report.changeCount === 0 && report.matched > 0 && (
            <p className="text-emerald-700 font-bold">No differences — the sheet matches the current database.</p>
          )}
        </div>
      )}
    </div>
  );
}
