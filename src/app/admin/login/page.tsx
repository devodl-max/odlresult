'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  Lock,
  Mail,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  ArrowRight,
  Eye,
  EyeOff,
} from 'lucide-react';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('admin@srisriuniversity.edu.in');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || 'Invalid admin credentials');
        setLoading(false);
        return;
      }

      router.replace('/admin/dashboard');
      router.refresh();
    } catch (err) {
      setError('Connection error. Please try again.');
      setLoading(false);
    }
  };

  const renderFormContent = () => (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Error Alert */}
      {error && (
        <div className="bg-rose-50 border-l-4 border-rose-600 p-4 rounded-r-lg flex items-center gap-3 text-sm text-rose-900 font-medium animate-fade-up">
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
          <div>{error}</div>
        </div>
      )}

      {/* Field 1: Admin Email */}
      <div className="space-y-1.5">
        <label className="block text-xs font-bold text-[#171A21] uppercase tracking-wider">
          Admin Email <span className="text-[#7B241C]">*</span>
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#667085]">
            <Mail className="w-5 h-5" />
          </div>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@srisriuniversity.edu.in"
            className="w-full pl-12 pr-4 h-[56px] lg:h-[60px] bg-white border border-[#DDE1E7] rounded-xl text-[#171A21] placeholder:text-[#667085]/60 focus:outline-none focus:ring-2 focus:ring-[#7B241C] focus:border-[#7B241C] text-base transition-all font-medium"
          />
        </div>
      </div>

      {/* Field 2: Password */}
      <div className="space-y-1.5">
        <label className="block text-xs font-bold text-[#171A21] uppercase tracking-wider">
          Password <span className="text-[#7B241C]">*</span>
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#667085]">
            <Lock className="w-5 h-5" />
          </div>
          <input
            type={showPassword ? 'text' : 'password'}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="w-full pl-12 pr-12 h-[56px] lg:h-[60px] bg-white border border-[#DDE1E7] rounded-xl text-[#171A21] placeholder:text-[#667085]/60 focus:outline-none focus:ring-2 focus:ring-[#7B241C] focus:border-[#7B241C] text-base transition-all font-medium"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute inset-y-0 right-0 pr-4 flex items-center text-[#667085] hover:text-[#7B241C] transition-colors"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? (
              <EyeOff className="w-5 h-5" />
            ) : (
              <Eye className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* LOGIN TO ADMIN PORTAL Button */}
      <button
        type="submit"
        disabled={loading}
        className="w-full h-[60px] bg-[#7B241C] hover:bg-[#641A12] text-white font-bold text-base rounded-xl shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2.5 group focus:outline-none focus:ring-2 focus:ring-[#C99A2E] focus:ring-offset-2 disabled:opacity-60 cursor-pointer mt-2"
      >
        {loading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin text-white" />
            <span>Authenticating...</span>
          </>
        ) : (
          <>
            <span>LOGIN TO ADMIN PORTAL</span>
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1.5 transition-transform duration-200" />
          </>
        )}
      </button>

      {/* Muted Personnel Notice */}
      <div className="pt-4 text-center text-xs text-[#667085] border-t border-[#DDE1E7]">
        Authorized ODL Examination Personnel Only
      </div>
    </form>
  );

  return (
    <div className="min-h-screen w-full bg-[#F8F9FB]">
      {/* ==================================== */}
      {/* DESKTOP LAYOUT (Split 50% / 50%)    */}
      {/* ==================================== */}
      <div className="hidden lg:flex w-full min-h-screen">
        {/* LEFT SIDE (50%) — Campus Photograph (Natural Image, No Full-Panel Overlay) */}
        <div className="w-1/2 min-h-screen bg-[url('/login-page.png')] bg-cover bg-center p-12 flex flex-col justify-between overflow-hidden relative">
          {/* Top Left: Logo Card */}
          <div className="relative z-10">
            <div className="bg-white px-4 py-2.5 rounded-xl shadow-md border border-slate-200/80 inline-block">
              <Image
                src="/assets/ssu-logo.png"
                alt="CDOE Sri Sri University Logo"
                width={190}
                height={60}
                className="object-contain h-9 w-auto"
                priority
              />
            </div>
          </div>

          {/* Bottom Left: Localized Text Card */}
          <div className="relative z-10 max-w-md animate-fade-up">
            <div className="bg-slate-950/75 backdrop-blur-md p-6 rounded-2xl border border-white/20 shadow-2xl text-white space-y-3">
              <span className="inline-block bg-[#D4A437] text-[#5E2214] font-extrabold text-xs uppercase tracking-widest px-3.5 py-1 rounded-full shadow-sm">
                ADMINISTRATION PORTAL
              </span>
              <h1 className="text-3xl xl:text-4xl font-serif font-bold text-white leading-tight drop-shadow-sm">
                Manage Examination Results
              </h1>
              <p className="text-sm text-slate-100 font-normal leading-relaxed">
                Authorized access for ODL examination and result administration.
              </p>

              <div className="pt-2 flex items-center gap-4 text-xs font-semibold text-white/95 border-t border-white/15">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#D4A437]" />
                  <span>Audit Logged</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#D4A437]" />
                  <span>Batch Processing</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#D4A437]" />
                  <span>Publish Control</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT SIDE (50%) */}
        <div className="w-1/2 min-h-screen bg-[#F8F9FB] flex flex-col justify-between p-12">
          <div className="max-w-[480px] w-full mx-auto my-auto space-y-8 animate-fade-up">
            {/* Header Icon & Title */}
            <div className="space-y-4">
              <div className="w-14 h-14 rounded-full border-2 border-[#7B241C]/20 bg-[#7B241C]/5 text-[#7B241C] flex items-center justify-center shadow-xs">
                <ShieldCheck className="w-7 h-7 text-[#7B241C]" />
              </div>
              <div>
                <span className="text-xs font-bold text-[#7B241C] uppercase tracking-wider block mb-1">
                  ODL ADMINISTRATION
                </span>
                <h2 className="text-3xl font-serif font-bold text-[#171A21]">
                  Admin Portal Login
                </h2>
                <p className="text-sm text-[#667085] mt-1.5 leading-relaxed">
                  Sign in to manage student results, programmes and examination records.
                </p>
              </div>
            </div>

            {/* Form */}
            {renderFormContent()}
          </div>

          {/* Footer */}
          <div className="max-w-[480px] w-full mx-auto pt-6 text-xs text-[#667085] flex items-center justify-between border-t border-[#DDE1E7]">
            <span>© CDOE Sri Sri University. All Rights Reserved.</span>
            <div className="flex items-center gap-3">
              <a href="#" className="hover:text-[#7B241C] transition-colors">Security Policy</a>
              <span>·</span>
              <a href="#" className="hover:text-[#7B241C] transition-colors">Admin Guidance</a>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================== */}
      {/* MOBILE VIEW (Single Column Stack)   */}
      {/* ==================================== */}
      <div className="lg:hidden flex flex-col min-h-screen bg-[#F8F9FB]">
        {/* Top Campus Panel (280px) */}
        <div className="h-[280px] relative bg-[url('/login-page.png')] bg-cover bg-center p-6 flex flex-col justify-between text-white overflow-hidden">
          {/* Logo at Top */}
          <div className="relative z-10">
            <div className="bg-white px-3.5 py-2 rounded-xl shadow-md border border-slate-200/80 inline-block">
              <Image
                src="/assets/ssu-logo.png"
                alt="CDOE Sri Sri University Logo"
                width={150}
                height={48}
                className="object-contain h-7 w-auto"
                priority
              />
            </div>
          </div>

          {/* Localized text card for mobile header */}
          <div className="relative z-10 bg-slate-950/75 backdrop-blur-md p-3.5 rounded-xl border border-white/20 space-y-0.5">
            <span className="inline-block bg-[#D4A437] text-[#5E2214] font-extrabold text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-md">
              ADMINISTRATION PORTAL
            </span>
            <h1 className="text-xl font-serif font-bold text-white leading-tight">Manage Examination Results</h1>
            <p className="text-[11px] text-slate-100 font-light">Authorized access for ODL result administration</p>
          </div>
        </div>

        {/* Below Image: White Rounded Card (Radius 24px) */}
        <div className="relative -mt-6 bg-white rounded-t-[24px] p-6 sm:p-8 flex-1 shadow-xl border-t border-[#DDE1E7] space-y-6 max-w-lg mx-auto w-full animate-fade-up">
          {/* Header Icon & Title */}
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-full border-2 border-[#7B241C]/20 bg-[#7B241C]/5 text-[#7B241C] flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-[#7B241C]" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-[#7B241C] uppercase tracking-wider block mb-0.5">
                ODL ADMINISTRATION
              </span>
              <h2 className="text-2xl font-serif font-bold text-[#171A21]">
                Admin Portal Login
              </h2>
              <p className="text-xs text-[#667085] mt-1">
                Sign in to manage student results, programmes and examination records.
              </p>
            </div>
          </div>

          {/* Form Content */}
          {renderFormContent()}

          {/* Mobile Footer */}
          <div className="pt-6 text-center text-xs text-[#667085] border-t border-[#DDE1E7] space-y-2">
            <div>© CDOE Sri Sri University. All Rights Reserved.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
