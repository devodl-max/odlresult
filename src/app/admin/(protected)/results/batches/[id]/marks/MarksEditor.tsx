'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Loader2, Save, CheckCircle2 } from 'lucide-react';

export interface EditorCourse {
  courseResultId: string;
  code: string;
  title: string;
  internal: number | null;
  external: number | null;
  maxInternal: number;
  maxExternal: number;
  internalOnly: boolean;
  rw: boolean;
  totalMarks: number | null;
  finalGrade: string;
  status: string;
}

export interface EditorStudent {
  semesterResultId: string;
  regNumber: string;
  name: string;
  sgpa: string;
  resultStatus: string;
  courses: EditorCourse[];
}

// Draft input state keyed by courseResultId
interface Draft {
  internal: string;
  external: string;
  rw: boolean;
}

function toInput(n: number | null): string {
  return n === null || n === undefined ? '' : String(n);
}

function StudentPanel({ student, onSaved }: { student: EditorStudent; onSaved: (sgpa: string, status: string) => void }) {
  const makeDraft = () => {
    const d: Record<string, Draft> = {};
    student.courses.forEach((c) => {
      d[c.courseResultId] = { internal: toInput(c.internal), external: toInput(c.external), rw: c.rw };
    });
    return d;
  };
  const [draft, setDraft] = useState<Record<string, Draft>>(makeDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ sgpa: string; resultStatus: string; changes: string[] } | null>(null);

  const set = (id: string, patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, [id]: { ...d[id], ...patch } }));
    setResult(null);
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const courses = student.courses.map((c) => {
        const d = draft[c.courseResultId];
        const internal = d.internal.trim() === '' ? null : Number(d.internal);
        const external = d.external.trim() === '' ? null : Number(d.external);
        return { courseResultId: c.courseResultId, internal, external, rw: d.rw };
      });
      const res = await fetch('/api/admin/results/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ semesterResultId: student.semesterResultId, courses }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Save failed');
      const sgpa = data.sgpa === null || data.sgpa === undefined ? '—' : Number(data.sgpa).toFixed(2);
      setResult({ sgpa, resultStatus: data.resultStatus, changes: data.changes || [] });
      onSaved(sgpa, data.resultStatus);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <div>
          <h2 className="font-serif font-bold text-lg text-ssu-navy">{student.name}</h2>
          <p className="text-xs font-mono text-slate-500">{student.regNumber}</p>
        </div>
        <p className="text-xs text-slate-500">
          Current SGPA <span className="font-mono font-bold text-ssu-navy">{student.sgpa}</span> ·{' '}
          <span className="font-bold">{student.resultStatus}</span>
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600 text-xs uppercase">
            <tr>
              <th className="p-3">Course</th>
              <th className="p-3 text-center">Assignment</th>
              <th className="p-3 text-center">End-Term</th>
              <th className="p-3 text-center">Withheld</th>
              <th className="p-3 text-center">Current</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {student.courses.map((c) => {
              const d = draft[c.courseResultId];
              return (
                <tr key={c.courseResultId}>
                  <td className="p-3">
                    <span className="font-mono font-bold text-ssu-navy">{c.code}</span>
                    <span className="block text-xs text-slate-500 max-w-xs truncate">{c.title}</span>
                  </td>
                  <td className="p-3 text-center">
                    <input
                      value={d.internal}
                      onChange={(e) => set(c.courseResultId, { internal: e.target.value })}
                      disabled={d.rw}
                      placeholder="NS"
                      className="w-20 border border-slate-300 rounded px-2 py-1 text-center font-mono text-sm disabled:bg-slate-100"
                    />
                    <span className="block text-[10px] text-slate-400">/ {c.maxInternal}</span>
                  </td>
                  <td className="p-3 text-center">
                    {c.internalOnly ? (
                      <span className="text-xs text-slate-400">—</span>
                    ) : (
                      <>
                        <input
                          value={d.external}
                          onChange={(e) => set(c.courseResultId, { external: e.target.value })}
                          disabled={d.rw}
                          placeholder="AB"
                          className="w-20 border border-slate-300 rounded px-2 py-1 text-center font-mono text-sm disabled:bg-slate-100"
                        />
                        <span className="block text-[10px] text-slate-400">/ {c.maxExternal}</span>
                      </>
                    )}
                  </td>
                  <td className="p-3 text-center">
                    <input
                      type="checkbox"
                      checked={d.rw}
                      onChange={(e) => set(c.courseResultId, { rw: e.target.checked })}
                      className="w-4 h-4 accent-ssu-navy"
                      title="Result withheld"
                    />
                  </td>
                  <td className="p-3 text-center text-xs">
                    <span className="font-mono text-slate-600">{c.totalMarks ?? '—'}</span>{' '}
                    <span className="font-bold text-slate-800">{c.finalGrade || c.status}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-slate-400">
        Leave <strong>Assignment</strong> blank for &ldquo;not submitted&rdquo; (NS) or <strong>End-Term</strong> blank for
        &ldquo;absent&rdquo; (AB). Tick <strong>Withheld</strong> to mark a course RW.
      </p>

      {error && <p className="text-xs font-bold text-rose-700">{error}</p>}

      {result && (
        <div className="text-xs bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-1">
          <p className="font-bold text-emerald-800 flex items-center gap-1">
            <CheckCircle2 className="w-4 h-4" /> Saved — new SGPA {result.sgpa} · {result.resultStatus}
          </p>
          {result.changes.length > 0 ? (
            <ul className="text-slate-700 list-disc pl-5">
              {result.changes.map((c, i) => (
                <li key={i} className="font-mono">{c}</li>
              ))}
            </ul>
          ) : (
            <p className="text-slate-500">No mark changes.</p>
          )}
        </div>
      )}

      <button
        onClick={save}
        disabled={busy}
        className="inline-flex items-center gap-2 bg-ssu-navy text-white font-bold text-sm px-5 py-2.5 rounded-lg shadow disabled:opacity-60"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 text-ssu-gold" />} Save &amp; recompute
      </button>
    </div>
  );
}

export function MarksEditor({ students }: { students: EditorStudent[] }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(students[0]?.semesterResultId ?? null);
  // Local overlay of saved SGPA/status so the list updates without a full reload
  const [overrides, setOverrides] = useState<Record<string, { sgpa: string; status: string }>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => s.regNumber.toLowerCase().includes(q) || s.name.toLowerCase().includes(q));
  }, [students, query]);

  const selected = students.find((s) => s.semesterResultId === selectedId) || null;

  if (students.length === 0) {
    return <div className="bg-white p-6 rounded-2xl border border-slate-200 text-sm text-slate-500">This batch has no student results.</div>;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or reg no."
              className="w-full border border-slate-300 rounded-lg pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="max-h-[70vh] overflow-auto divide-y divide-slate-100">
          {filtered.map((s) => {
            const o = overrides[s.semesterResultId];
            const sgpa = o?.sgpa ?? s.sgpa;
            const status = o?.status ?? s.resultStatus;
            const active = s.semesterResultId === selectedId;
            return (
              <button
                key={s.semesterResultId}
                onClick={() => setSelectedId(s.semesterResultId)}
                className={`w-full text-left p-3 hover:bg-slate-50 ${active ? 'bg-ssu-navy/5 border-l-4 border-ssu-gold' : ''}`}
              >
                <span className="font-semibold text-sm text-slate-900 block truncate">{s.name}</span>
                <span className="font-mono text-xs text-slate-500">{s.regNumber}</span>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  SGPA <span className="font-mono font-bold">{sgpa}</span> · {status}
                </span>
              </button>
            );
          })}
          {filtered.length === 0 && <p className="p-4 text-xs text-slate-400">No students match.</p>}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        {selected ? (
          <StudentPanel
            key={selected.semesterResultId}
            student={selected}
            onSaved={(sgpa, status) => {
              setOverrides((o) => ({ ...o, [selected.semesterResultId]: { sgpa, status } }));
              router.refresh();
            }}
          />
        ) : (
          <p className="text-sm text-slate-500">Select a student to edit their marks.</p>
        )}
      </div>
    </div>
  );
}
