import React from 'react';
import Link from 'next/link';
import { CalendarDays, Download, FileSpreadsheet, Send } from 'lucide-react';

/** How results get onto the portal: import the COE sheet, add DOBs, publish the batch. */
export function UploadResultsCallout() {
  const steps = [
    {
      href: '/admin/results/upload',
      icon: FileSpreadsheet,
      title: '1. Import COE marks sheet',
      text: 'Upload the "... Marks ... For COE.xlsx" file as received. Grades, SGPA and the result are worked out from the marks.',
    },
    {
      href: '/admin/students',
      icon: CalendarDays,
      title: '2. Upload dates of birth',
      text: 'Students log in with their date of birth, which the COE sheets do not contain.',
    },
    {
      href: '/admin/results/batches',
      icon: Send,
      title: '3. Review and publish',
      text: 'Imported results stay in draft until you publish the batch. Preview any grade card first.',
    },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="font-serif font-bold text-lg text-slate-900">Publishing a result</h2>
        <a
          href="/templates/SSU_COE_Marks_Template.xlsx"
          download
          className="inline-flex items-center gap-2 text-xs font-bold text-[#603020] bg-[#603020]/10 hover:bg-[#603020]/20 px-3 py-2 rounded-lg"
        >
          <Download className="w-3.5 h-3.5" /> COE marks sheet template (.xlsx)
        </a>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {steps.map(({ href, icon: Icon, title, text }) => (
          <Link key={href} href={href} className="block border border-slate-200 hover:border-[#603020] rounded-xl p-4 transition-colors">
            <span className="flex items-center gap-2 font-bold text-sm text-[#603020]">
              <Icon className="w-4 h-4 text-[#D4AF37]" /> {title}
            </span>
            <span className="block text-xs text-slate-600 mt-1">{text}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
