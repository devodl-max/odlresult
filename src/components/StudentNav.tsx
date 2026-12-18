'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  FileText,
  Archive,
  GraduationCap,
  LogOut,
  Menu,
  X,
  User,
  Lock,
} from 'lucide-react';

interface StudentNavProps {
  student: {
    name: string;
    regNumber: string;
    programmeName?: string;
  };
}

export function StudentNav({ student }: StudentNavProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { name: 'Dashboard', href: '/student/dashboard', icon: LayoutDashboard, active: true },
    { name: 'Latest Result', href: '/student/latest-result', icon: FileText, active: true },
    { name: 'Result Archive', href: '#', icon: Archive, active: false, badge: 'Coming Soon' },
    { name: 'Semester Result Status', href: '#', icon: GraduationCap, active: false, badge: 'Coming Soon' },
  ];

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
      {/* Top Banner */}
      <div className="bg-[#603020] text-white px-4 sm:px-6 py-1.5 text-[11px] sm:text-xs font-medium flex justify-between items-center">
        <span className="flex items-center gap-2 truncate">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse inline-block"></span>
          <span>CDOE SRI SRI UNIVERSITY — STUDENT RESULT PORTAL</span>
        </span>
        <span className="text-white/80 hidden sm:inline">
          Official Examination Portal
        </span>
      </div>

      {/* Main Navbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 sm:h-20">
          {/* Logo & Portal Brand */}
          <Link href="/student/dashboard" className="flex items-center gap-3 group">
            <div className="relative w-36 sm:w-44 h-10 sm:h-12 shrink-0">
              <Image
                src="/assets/ssu-logo.png"
                alt="CDOE Sri Sri University Logo"
                width={180}
                height={55}
                className="object-contain w-full h-full"
                priority
              />
            </div>
            <div className="hidden md:block pl-3 border-l border-slate-200">
              <span className="block text-xs font-bold uppercase tracking-wider text-[#603020]">
                RESULTS PORTAL
              </span>
              <span className="block text-[11px] text-slate-500 font-sans">
                CDOE Sri Sri University
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1.5">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = link.active && pathname === link.href;

              if (!link.active) {
                return (
                  <span
                    key={link.name}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 bg-slate-50/70 border border-slate-200/50 cursor-not-allowed select-none"
                    title="Feature currently inactive"
                  >
                    <Icon className="w-3.5 h-3.5 text-slate-400" />
                    {link.name}
                    <span className="text-[9px] bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded font-bold uppercase">
                      Soon
                    </span>
                  </span>
                );
              }

              return (
                <Link
                  key={link.name}
                  href={link.href}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-[#603020] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-[#603020]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#D4AF37]' : 'text-slate-500'}`} />
                  {link.name}
                </Link>
              );
            })}
          </nav>

          {/* Student Profile & Logout */}
          <div className="hidden sm:flex items-center gap-3">
            <div className="text-right">
              <span className="block text-xs font-bold text-slate-900 truncate max-w-[180px]">
                {student.name}
              </span>
              <span className="block text-[11px] font-mono text-[#603020] font-semibold">
                {student.regNumber}
              </span>
            </div>

            <div className="w-8 h-8 rounded-full bg-[#603020]/10 border border-[#603020]/20 flex items-center justify-center text-[#603020]">
              <User className="w-4 h-4" />
            </div>

            <form action="/api/student/logout" method="POST">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-lg border border-rose-200 transition-colors cursor-pointer"
                title="Logout from session"
              >
                <LogOut className="w-3.5 h-3.5" />
                Logout
              </button>
            </form>
          </div>

          {/* Mobile Menu Button */}
          <div className="flex items-center gap-2 lg:hidden">
            <form action="/api/student/logout" method="POST" className="sm:hidden">
              <button
                type="submit"
                className="p-2 text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                title="Logout"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </form>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-slate-700 hover:bg-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#603020]"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-5 space-y-3 animate-fade-up">
          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Logged in as</p>
              <p className="text-sm font-bold text-slate-900">{student.name}</p>
              <p className="text-xs font-mono text-[#603020] font-semibold">{student.regNumber}</p>
            </div>
            <form action="/api/student/logout" method="POST">
              <button
                type="submit"
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 bg-white border border-rose-200 px-3 py-1.5 rounded-md shadow-sm"
              >
                <LogOut className="w-3.5 h-3.5" />
                Logout
              </button>
            </form>
          </div>

          <nav className="space-y-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = link.active && pathname === link.href;

              if (!link.active) {
                return (
                  <div
                    key={link.name}
                    className="flex items-center justify-between px-4 py-2.5 rounded-lg text-sm text-slate-400 bg-slate-50/70"
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4 text-slate-400" />
                      {link.name}
                    </span>
                    <span className="text-[10px] bg-slate-200 text-slate-600 px-2 py-0.5 rounded font-semibold">
                      Coming Soon
                    </span>
                  </div>
                );
              }

              return (
                <Link
                  key={link.name}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-[#603020] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-[#603020]'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? 'text-[#D4AF37]' : 'text-slate-500'}`} />
                  {link.name}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
