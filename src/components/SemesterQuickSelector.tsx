'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, XCircle, ArrowRight, AlertCircle } from 'lucide-react';

interface SemesterStatusItem {
  semester: string;
  semesterDisplay: string;
  isPublished: boolean;
  resultStatus?: string;
  sgpa?: number | string;
  totalCredits?: number;
  declarationDate?: string;
  examSession?: string;
  semesterResultId?: string;
}

interface SemesterQuickSelectorProps {
  semesters: SemesterStatusItem[];
}

export function SemesterQuickSelector({ semesters }: SemesterQuickSelectorProps) {
  // Find first published semester or default to Semester 1
  const initialIndex = semesters.findIndex((s) => s.isPublished);
  const [selectedSemesterIdx, setSelectedSemesterIdx] = useState(
    initialIndex !== -1 ? initialIndex : 0
  );

  const selected = semesters[selectedSemesterIdx] || semesters[0];

  return (
    <div className="space-y-4">
      {/* Dropdown Selector */}
      <div>
        <label htmlFor="dashboard-semester-select" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
          Select Semester
        </label>
        <select
          id="dashboard-semester-select"
          value={selectedSemesterIdx}
          onChange={(e) => setSelectedSemesterIdx(Number(e.target.value))}
          className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#603020] focus:border-[#603020]"
        >
          {semesters.map((s, idx) => (
            <option key={s.semester} value={idx}>
              {s.semesterDisplay} {s.isPublished ? `— (${s.resultStatus || 'PUBLISHED'})` : '— (Not Published)'}
            </option>
          ))}
        </select>
      </div>

      {/* Selected Semester Status Box */}
      {selected.isPublished ? (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              {selected.semesterDisplay}
            </span>
            <span
              className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full ${
                selected.resultStatus?.toUpperCase() === 'PASS'
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-rose-100 text-rose-800 border border-rose-300'
              }`}
            >
              {selected.resultStatus?.toUpperCase() === 'PASS' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <XCircle className="w-3.5 h-3.5 text-rose-600" />
              )}
              {selected.resultStatus || 'PASS'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-200">
            <div>
              <span className="text-slate-500 block">SGPA</span>
              <span className="font-bold text-base text-[#603020] font-mono">
                {typeof selected.sgpa === 'number' ? selected.sgpa.toFixed(2) : selected.sgpa || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Credits</span>
              <span className="font-bold text-base text-slate-800 font-mono">
                {selected.totalCredits || '—'}
              </span>
            </div>
          </div>

          {selected.declarationDate && (
            <p className="text-[11px] text-slate-500">
              Declared on: <strong className="text-slate-700">{selected.declarationDate}</strong>
            </p>
          )}

          <Link
            href={`/student/semester-status?sem=${selected.semester}`}
            className="inline-flex items-center justify-center gap-2 w-full bg-white hover:bg-[#603020] text-[#603020] hover:text-white border border-[#603020] font-semibold text-xs py-2 px-3 rounded-lg transition-colors shadow-sm"
          >
            View Detailed Result
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="bg-amber-50/60 border border-amber-200/80 rounded-xl p-4 text-center space-y-2">
          <AlertCircle className="w-6 h-6 text-amber-600 mx-auto" />
          <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wide">
            {selected.semesterDisplay} Not Published
          </h4>
          <p className="text-xs text-amber-800">
            No published results are currently available for this semester.
          </p>
        </div>
      )}
    </div>
  );
}
