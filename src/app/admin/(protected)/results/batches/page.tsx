import React from 'react';
import { db } from '@/lib/db';
import { FileSpreadsheet, Download, Pencil } from 'lucide-react';
import Link from 'next/link';
import { BatchActions } from './BatchActions';

export const dynamic = 'force-dynamic';

export default async function ResultBatchesPage() {
  const batches = await db.resultBatch.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      programme: true,
      _count: { select: { semesterResults: true } },
    },
  });

  // Students without a DOB cannot log in, so flag them before a batch is published
  const noDob = await db.semesterResult.findMany({
    where: { resultBatchId: { in: batches.map((b) => b.id) }, student: { dob: '' } },
    select: { resultBatchId: true },
  });
  const missingDobByBatch = new Map<string, number>();
  noDob.forEach((r) => missingDobByBatch.set(r.resultBatchId!, (missingDobByBatch.get(r.resultBatchId!) || 0) + 1));

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex justify-between items-center bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-ssu-gold">
            RESULT CONTROL
          </span>
          <h1 className="text-2xl font-serif font-bold text-ssu-navy mt-0.5">
            Result Batches Management
          </h1>
          <p className="text-xs text-slate-500 font-sans">
            Manage imported result batches, view rendering modes, publish, unpublish, or delete datasets
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/api/admin/export/marks"
            className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-ssu-navy font-semibold text-xs px-4 py-2.5 rounded-lg shadow border border-slate-300 transition-all"
          >
            <Download className="w-4 h-4 text-ssu-gold" />
            Download All Marks
          </a>
          <Link
            href="/admin/results/upload"
            className="inline-flex items-center gap-2 bg-ssu-navy hover:bg-ssu-navy-light text-white font-semibold text-xs px-4 py-2.5 rounded-lg shadow transition-all"
          >
            <FileSpreadsheet className="w-4 h-4 text-ssu-gold" />
            Upload New Batch
          </Link>
        </div>
      </div>

      {/* Batches Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-ssu-navy text-white text-xs font-semibold uppercase tracking-wider">
            <tr>
              <th className="p-4 border-b border-ssu-gold">Batch Info</th>
              <th className="p-4 border-b border-ssu-gold">Programme / Sem</th>
              <th className="p-4 border-b border-ssu-gold">Source File</th>
              <th className="p-4 border-b border-ssu-gold text-center">Missing DOB</th>
              <th className="p-4 border-b border-ssu-gold text-center">Students</th>
              <th className="p-4 border-b border-ssu-gold text-center">Status</th>
              <th className="p-4 border-b border-ssu-gold text-center">Marks</th>
              <th className="p-4 border-b border-ssu-gold text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-slate-800">
            {batches.map((b) => (
              <tr key={b.id} className="hover:bg-slate-50">
                <td className="p-4">
                  <span className="font-bold text-slate-900 block">{b.examinationSession} · {b.examinationType}</span>
                  <span className="text-xs text-slate-500">Batch: {b.batch}</span>
                </td>
                <td className="p-4">
                  <span className="font-bold text-ssu-navy block">{b.programme.code}</span>
                  <span className="text-xs text-slate-600">Sem {b.semester} ({b.academicSession})</span>
                </td>
                <td className="p-4 text-xs font-mono text-slate-700 truncate max-w-xs">{b.sourceFile}</td>
                <td className="p-4 text-center">
                  {missingDobByBatch.get(b.id) ? (
                    <Link
                      href="/admin/students"
                      title="These students can't log in until their DOB is uploaded"
                      className="text-xs font-bold text-rose-700 underline"
                    >
                      {missingDobByBatch.get(b.id)} student(s)
                    </Link>
                  ) : (
                    <span className="text-xs text-emerald-700 font-bold">None</span>
                  )}
                </td>
                <td className="p-4 text-center font-mono font-bold text-slate-900">
                  {b._count.semesterResults}
                </td>
                <td className="p-4 text-center">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded text-xs font-bold ${
                      b.status === 'PUBLISHED'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-amber-100 text-amber-800 border border-amber-300'
                    }`}
                  >
                    {b.status}
                  </span>
                </td>
                <td className="p-4 text-center">
                  <div className="flex items-center justify-center gap-2">
                    <a
                      href={`/api/admin/export/marks?batchId=${b.id}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-ssu-navy bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded border border-slate-300"
                      title="Download this batch's marks"
                    >
                      <Download className="w-3.5 h-3.5 text-ssu-gold" /> Excel
                    </a>
                    <Link
                      href={`/admin/results/batches/${b.id}/marks`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-ssu-navy bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded border border-slate-300"
                      title="Edit marks in the browser"
                    >
                      <Pencil className="w-3.5 h-3.5 text-ssu-gold" /> Edit
                    </Link>
                  </div>
                </td>
                <td className="p-4 text-center">
                  <BatchActions batchId={b.id} currentStatus={b.status} missingDob={missingDobByBatch.get(b.id) || 0} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
