import React from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getStudentSession } from '@/lib/student-auth';
import { db } from '@/lib/db';
import { StudentNav } from '@/components/StudentNav';
import { GraduationCap, ArrowLeft, Lock } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function StudentSemesterStatusPage() {
  const session = await getStudentSession();

  if (!session) {
    redirect('/student/login');
  }

  const student = await db.student.findUnique({
    where: { id: session.studentId },
    include: { programme: true },
  });

  return (
    <div className="min-h-screen bg-[#F8F8F8] flex flex-col font-sans">
      <StudentNav
        student={{
          name: student?.name || session.name,
          regNumber: student?.regNumber || session.regNumber,
          programmeName: student?.programme.name,
        }}
      />

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 py-16 text-center space-y-6">
        <div className="bg-white p-8 sm:p-12 rounded-2xl border border-slate-200 shadow-sm space-y-4 max-w-lg mx-auto">
          <div className="w-14 h-14 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>

          <div className="space-y-1">
            <span className="text-xs font-bold text-amber-700 bg-amber-100/80 px-3 py-1 rounded-full uppercase tracking-wider">
              Currently Unavailable
            </span>
            <h2 className="text-2xl font-serif font-bold text-slate-900 mt-2">
              Semester Result Status is Inactive
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Semester-wise result progression tracking is currently undergoing scheduled maintenance. Please access your published subjects via the Latest Result service.
            </p>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row justify-center gap-3">
            <Link
              href="/student/latest-result"
              className="inline-flex items-center justify-center gap-2 bg-[#603020] hover:bg-[#4A2518] text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition-all"
            >
              View Latest Result
            </Link>

            <Link
              href="/student/dashboard"
              className="inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Return to Dashboard
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
