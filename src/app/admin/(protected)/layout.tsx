import React from 'react';
import { redirect } from 'next/navigation';
import { getAdminSession, isAdminRole } from '@/lib/auth';
import { AdminSidebar } from '@/components/AdminSidebar';
import { AdminHeader } from '@/components/AdminHeader';

export default async function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();

  // Strict Server-Side Authentication & Role Guard
  if (!session || !isAdminRole(session.role)) {
    redirect('/admin/login');
  }

  return (
    <div className="flex min-h-screen bg-slate-100 font-sans">
      <AdminSidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <AdminHeader adminName={session.name} />
        <main className="flex-1 p-6 sm:p-8 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
