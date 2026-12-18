import React from 'react';
import Link from 'next/link';
import { db } from '@/lib/db';
import { formatSgpa } from '@/lib/grading';
import { UploadResultsCallout } from '@/components/admin/UploadResultsCallout';
import {
  FileText,
  CheckCircle2,
  Calendar,
  Layers,
  Sparkles,
  ArrowRight,
  ExternalLink,
  Users,
  GraduationCap,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AdminLatestResultPage() {
  // Fetch active programmes for selection
  const programmes = await db.programme.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { code: 'asc' },
  });

  // Fetch the current Latest Result publication batch
  const latestBatch = await db.resultBatch.findFirst({
    where: { status: 'PUBLISHED' },
    orderBy: { createdAt: 'desc' },
    include: {
      programme: true,
      semesterResults: {
        include: {
          student: true,
          courseResults: {
            include: { course: true },
          },
        },
        orderBy: { student: { regNumber: 'asc' } },
      },
    },
  });

  // Group latest published students and their multiple semesters
  const studentMap = new Map<
    string,
    {
      student: { name: string; regNumber: string; rollNumber: string; batch: string };
      semesters: Array<{ semester: string; sgpa: number | null; resultStatus: string; coursesCount: number }>;
    }
  >();

  if (latestBatch) {
    latestBatch.semesterResults.forEach((sr) => {
      const sId = sr.student.id;
      if (!studentMap.has(sId)) {
        studentMap.set(sId, {
          student: {
            name: sr.student.name,
            regNumber: sr.student.regNumber,
            rollNumber: sr.student.rollNumber,
            batch: sr.student.batch,
          },
          semesters: [],
        });
      }
      studentMap.get(sId)!.semesters.push({
        semester: sr.semester,
        sgpa: sr.sgpa,
        resultStatus: sr.resultStatus,
        coursesCount: sr.courseResults.length,
      });
    });
  }

  const publishedStudentsList = Array.from(studentMap.values());

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#603020] uppercase tracking-wider mb-1">
            <FileText className="w-4 h-4" />
            Admin Module 1
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900">
            Latest Result Management
          </h1>
          <p className="text-xs text-slate-500">
            Manage the currently active university examination results visible on the student portal.
          </p>
        </div>

        <a
          href="/admin/results/upload"
          className="inline-flex items-center gap-2 bg-[#603020] hover:bg-[#4A2518] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-md transition-all"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
          Create / Replace Latest Result
        </a>
      </div>

      {/* CSV Template Downloader Box */}
      <UploadResultsCallout />

      {/* ────────────────────────────────────────────────────────── */}
      {/* SECTION 1: CURRENT ACTIVE LATEST PUBLICATION               */}
      {/* ────────────────────────────────────────────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif font-bold text-lg text-slate-900">
            CURRENT LATEST PUBLICATION
          </h2>
          <span className="text-xs text-slate-500">Live on Student Portal</span>
        </div>

        {latestBatch ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#603020] block">
                  Active Examination
                </span>
                <h3 className="text-2xl font-serif font-bold text-slate-900 mt-0.5">
                  {latestBatch.examinationSession} Examination
                </h3>
                <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                  <Calendar className="w-3.5 h-3.5" />
                  Academic Session: <strong>{latestBatch.academicSession}</strong> | Published on:{' '}
                  <strong>{latestBatch.publishedAt ? new Date(latestBatch.publishedAt).toLocaleDateString('en-GB') : '—'}</strong>
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-bold px-3.5 py-1.5 rounded-full">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  PUBLISHED
                </span>
              </div>
            </div>

            {/* Candidate & Multi-Semester Records Overview */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700 uppercase tracking-wider">
                  Published Candidate Records ({publishedStudentsList.length})
                </span>
                <span className="text-slate-500">Supports Multi-Semester Results</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse min-w-[650px]">
                  <thead>
                    <tr className="bg-[#603020] text-white uppercase text-[11px]">
                      <th className="py-2.5 px-3">Reg. Number</th>
                      <th className="py-2.5 px-3">Student Name</th>
                      <th className="py-2.5 px-3">Roll Number</th>
                      <th className="py-2.5 px-3">Batch</th>
                      <th className="py-2.5 px-3">Published Semesters</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {publishedStudentsList.map((st, idx) => (
                      <tr key={st.student.regNumber} className={idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}>
                        <td className="py-3 px-3 font-mono font-bold text-[#603020]">{st.student.regNumber}</td>
                        <td className="py-3 px-3 font-semibold text-slate-900">{st.student.name}</td>
                        <td className="py-3 px-3 font-mono text-slate-600">{st.student.rollNumber}</td>
                        <td className="py-3 px-3 text-slate-600">{st.student.batch}</td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap gap-1.5">
                            {st.semesters.map((sem) => (
                              <span
                                key={sem.semester}
                                className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-[11px] font-semibold text-slate-800"
                              >
                                Sem {sem.semester} (SGPA: {formatSgpa(sem.sgpa)})
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className="inline-block bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded text-[10px]">
                            PUBLISHED
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
            <FileText className="w-10 h-10 text-slate-400 mx-auto" />
            <h3 className="font-serif font-bold text-lg text-slate-800">No Active Latest Result</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Follow the three steps above to import and publish your first examination result.
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
