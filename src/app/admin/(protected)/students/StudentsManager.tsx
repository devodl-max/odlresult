'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Pencil, Loader2, X } from 'lucide-react';

export interface StudentRow {
  id: string;
  regNumber: string;
  rollNumber: string;
  name: string;
  dob: string; // ISO YYYY-MM-DD or ''
  programmeCode: string;
  sgpa: string; // pre-formatted, or 'N/A'
  status: string; // PUBLISHED / DRAFT / NO RESULT
  resultId: string | null;
}

function isoToDmy(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

function EditModal({ student, onClose, onSaved }: { student: StudentRow; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(student.name);
  const [roll, setRoll] = useState(student.rollNumber);
  const [dob, setDob] = useState(isoToDmy(student.dob));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/students/${student.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, rollNumber: roll, dob }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Save failed');
      onSaved();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-serif font-bold text-lg text-ssu-navy">Edit student</h3>
            <p className="text-xs font-mono text-slate-500">{student.regNumber}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <label className="block text-xs font-bold text-slate-700">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-sans font-normal" />
        </label>
        <label className="block text-xs font-bold text-slate-700">
          Roll Number
          <input value={roll} onChange={(e) => setRoll(e.target.value)} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono font-normal" />
        </label>
        <label className="block text-xs font-bold text-slate-700">
          Date of Birth (DD/MM/YYYY) — the student&apos;s login password
          <input value={dob} onChange={(e) => setDob(e.target.value)} placeholder="DD/MM/YYYY" className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono font-normal" />
        </label>

        {error && <p className="text-xs font-bold text-rose-700">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button onClick={onClose} className="text-xs font-bold text-slate-600 px-4 py-2 rounded-lg border border-slate-300">Cancel</button>
          <button onClick={save} disabled={busy} className="inline-flex items-center gap-2 bg-ssu-navy text-white text-xs font-bold px-4 py-2 rounded-lg disabled:opacity-60">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Save changes
          </button>
        </div>
      </div>
    </div>
  );
}

export function StudentsManager({ students }: { students: StudentRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<StudentRow | null>(null);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50">
        <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">{students.length} students</span>
        <a
          href="/api/admin/export/students"
          className="inline-flex items-center gap-2 bg-ssu-navy hover:bg-ssu-navy-light text-white text-xs font-bold px-4 py-2 rounded-lg shadow"
        >
          <Download className="w-4 h-4 text-ssu-gold" /> Download student database (.xlsx)
        </a>
      </div>

      <table className="w-full text-left text-sm">
        <thead className="bg-ssu-navy text-white text-xs font-semibold uppercase">
          <tr>
            <th className="p-4 border-b border-ssu-gold">Reg Number</th>
            <th className="p-4 border-b border-ssu-gold">Student Name</th>
            <th className="p-4 border-b border-ssu-gold">Programme</th>
            <th className="p-4 border-b border-ssu-gold">Date of Birth</th>
            <th className="p-4 border-b border-ssu-gold text-center">SGPA</th>
            <th className="p-4 border-b border-ssu-gold text-center">Status</th>
            <th className="p-4 border-b border-ssu-gold text-center">Grade Sheet</th>
            <th className="p-4 border-b border-ssu-gold text-center">Edit</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-slate-800">
          {students.map((s) => (
            <tr key={s.id} className="hover:bg-slate-50">
              <td className="p-4 font-mono font-bold text-ssu-navy">{s.regNumber}</td>
              <td className="p-4 font-semibold text-slate-900">{s.name}</td>
              <td className="p-4 text-xs font-semibold text-slate-700">{s.programmeCode}</td>
              <td className="p-4 font-mono text-xs text-slate-600">
                {s.dob ? isoToDmy(s.dob) : <span className="font-sans font-bold text-rose-700">Missing — can&apos;t log in</span>}
              </td>
              <td className="p-4 text-center font-mono font-bold">{s.sgpa}</td>
              <td className="p-4 text-center">
                <span
                  className={`px-2.5 py-0.5 rounded text-xs font-bold ${
                    s.status === 'PUBLISHED'
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : 'bg-amber-100 text-amber-800 border border-amber-300'
                  }`}
                >
                  {s.status}
                </span>
              </td>
              <td className="p-4 text-center">
                {s.resultId ? (
                  <a
                    href={`/api/result/grade-card/${s.resultId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-ssu-navy hover:underline bg-slate-100 px-3 py-1.5 rounded border border-slate-300"
                  >
                    <Download className="w-3.5 h-3.5 text-ssu-gold" /> PDF
                  </a>
                ) : (
                  '—'
                )}
              </td>
              <td className="p-4 text-center">
                <button
                  onClick={() => setEditing(s)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-ssu-navy hover:underline bg-slate-100 px-3 py-1.5 rounded border border-slate-300"
                >
                  <Pencil className="w-3.5 h-3.5 text-ssu-gold" /> Edit
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {editing && (
        <EditModal
          student={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
