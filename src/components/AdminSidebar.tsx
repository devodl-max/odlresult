'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  FileText,
  Archive,
  GraduationCap,
  ShieldCheck,
  Settings,
  LogOut,
  Upload,
  Send,
  Users,
  BookOpen,
} from 'lucide-react';

export function AdminSidebar() {
  const pathname = usePathname();

  const resultNavItems = [
    { name: 'Upload Results', href: '/admin/results/upload', icon: Upload },
    { name: 'Publish / Batches', href: '/admin/results/batches', icon: Send },
    { name: 'Students & DOB', href: '/admin/students', icon: Users },
    { name: 'Latest Result', href: '/admin/results/latest', icon: FileText },
    { name: 'Result Archive', href: '/admin/results/archive', icon: Archive },
    { name: 'Semester Result Status', href: '/admin/results/semester-status', icon: GraduationCap },
  ];

  const systemNavItems = [
    { name: 'Programmes', href: '/admin/programmes', icon: BookOpen },
    { name: 'Settings', href: '/admin/settings', icon: Settings },
    { name: 'Audit Logs', href: '/admin/audit-logs', icon: ShieldCheck },
  ];

  return (
    <aside className="w-64 bg-[#603020] text-white min-h-screen flex flex-col border-r border-[#D4AF37]/30 shrink-0">
      {/* Header Logo */}
      <div className="p-5 border-b border-white/10 space-y-2">
        <div className="bg-white px-3 py-1.5 rounded-lg shadow-sm flex items-center h-10 w-44">
          <Image
            src="/assets/ssu-logo.png"
            alt="CDOE Sri Sri University Logo"
            width={160}
            height={50}
            className="object-contain w-auto h-full"
            priority
          />
        </div>
        <div>
          <h2 className="font-serif font-bold text-sm tracking-wide text-white">CDOE Sri Sri University</h2>
          <p className="text-[10px] text-[#D4AF37] uppercase tracking-wider font-semibold">
            Results Administration
          </p>
        </div>
      </div>

      {/* Main Navigation */}
      <div className="flex-1 p-4 space-y-6 font-sans text-sm">
        {/* Dashboard Link */}
        <div>
          <Link
            href="/admin/dashboard"
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${
              pathname === '/admin/dashboard'
                ? 'bg-[#D4AF37] text-[#603020] font-bold shadow-md'
                : 'text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            <LayoutDashboard className={`w-4 h-4 ${pathname === '/admin/dashboard' ? 'text-[#603020]' : 'text-[#D4AF37]'}`} />
            Dashboard
          </Link>
        </div>

        {/* RESULTS SECTION (Primary Three-Module Group) */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/50 px-4 block">
            RESULTS
          </span>
          {resultNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${
                  isActive
                    ? 'bg-[#D4AF37] text-[#603020] font-bold shadow-md'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#603020]' : 'text-[#D4AF37]'}`} />
                {item.name}
              </Link>
            );
          })}
        </div>

        {/* SYSTEM SECTION */}
        <div className="space-y-1.5 pt-2 border-t border-white/10">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/50 px-4 block">
            SYSTEM
          </span>
          {systemNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium transition-all ${
                  isActive
                    ? 'bg-[#D4AF37] text-[#603020] font-bold shadow-md'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#603020]' : 'text-[#D4AF37]'}`} />
                {item.name}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Logout & Footer */}
      <div className="p-4 border-t border-white/10 space-y-3">
        <form action="/api/admin/logout" method="POST">
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-rose-900/40 hover:bg-rose-900/60 text-rose-200 hover:text-white rounded-lg text-xs font-semibold border border-rose-700/50 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout from Console
          </button>
        </form>

        <div className="text-[11px] text-white/50 text-center">
          SSU Results Platform v2.0
        </div>
      </div>
    </aside>
  );
}
