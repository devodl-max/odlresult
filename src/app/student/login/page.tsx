'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  Calendar,
  GraduationCap,
  Hash,
  Loader2,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

interface ProgrammeItem {
  id: string;
  code: string;
  name: string;
}

export default function StudentLoginPage() {
  const router = useRouter();

  const [programmes, setProgrammes] = useState<ProgrammeItem[]>([]);
  const [loadingProgrammes, setLoadingProgrammes] = useState(true);

  const [regNumber, setRegNumber] = useState('');
  const [dob, setDob] = useState('');
  const [programmeId, setProgrammeId] = useState('');

  const [searching, setSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    async function fetchProgrammes() {
      try {
        const res = await fetch('/api/programmes');
        const data = await res.json();
        if (data.success && Array.isArray(data.programmes)) {
          setProgrammes(data.programmes);
        }
      } catch (err) {
        console.error('Failed to load programmes:', err);
      } finally {
        setLoadingProgrammes(false);
      }
    }
    fetchProgrammes();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!regNumber.trim()) {
      setErrorMessage('Please enter your Registration Number.');
      return;
    }

    if (!dob) {
      setErrorMessage('Please enter or select your Date of Birth.');
      return;
    }

    if (!programmeId) {
      setErrorMessage('Please select your Programme.');
      return;
    }

    setSearching(true);

    try {
      const res = await fetch('/api/student/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          regNumber: regNumber.trim(),
          dob,
          programmeId,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMessage(
          data.error ||
            "We couldn't find a matching result. Please check your details and try again."
        );
        setSearching(false);
        return;
      }

      router.push('/student/dashboard');
      router.refresh();
    } catch (err) {
      setErrorMessage(
        "We couldn't find a matching result. Please check your details and try again."
      );
      setSearching(false);
    }
  };

  const renderFormContent = () => (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Inline Error Display */}
      {errorMessage && (
        <div className="bg-rose-50 border-l-4 border-rose-600 p-4 rounded-r-lg flex items-start gap-3 text-sm text-rose-900 font-medium animate-fade-up">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>{errorMessage}</div>
        </div>
      )}

      {/* Field 1: Registration Number */}
      <div className="space-y-1.5">
        <label
          htmlFor="regNumber"
          className="block text-sm font-semibold text-[#1A1A1A]"
        >
          Registration Number <span className="text-[#8B1A1A]">*</span>
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#667085]">
            <Hash className="w-5 h-5" />
          </div>
          <input
            id="regNumber"
            type="text"
            required
            autoComplete="off"
            value={regNumber}
            onChange={(e) => setRegNumber(e.target.value)}
            placeholder="Enter your Registration Number"
            className="w-full pl-12 pr-4 h-[56px] lg:h-[60px] bg-white border border-[#E5E5E5] rounded-xl text-[#1A1A1A] placeholder:text-[#667085]/60 focus:outline-none focus:ring-2 focus:ring-[#7A2F1B] focus:border-[#7A2F1B] text-base transition-all font-medium"
          />
        </div>
        <p className="text-xs text-[#667085]">Example: 2026MBA001</p>
      </div>

      {/* Field 2: Date of Birth */}
      <div className="space-y-1.5">
        <label
          htmlFor="dob"
          className="block text-sm font-semibold text-[#1A1A1A]"
        >
          Date of Birth <span className="text-[#8B1A1A]">*</span>
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#667085]">
            <Calendar className="w-5 h-5" />
          </div>
          <input
            id="dob"
            type="date"
            required
            value={dob}
            onChange={(e) => setDob(e.target.value)}
            className="w-full pl-12 pr-4 h-[56px] lg:h-[60px] bg-white border border-[#E5E5E5] rounded-xl text-[#1A1A1A] placeholder:text-[#667085]/60 focus:outline-none focus:ring-2 focus:ring-[#7A2F1B] focus:border-[#7A2F1B] text-base transition-all font-medium"
          />
        </div>
        <p className="text-xs text-[#667085]">Format: DD / MM / YYYY</p>
      </div>

      {/* Field 3: Programme */}
      <div className="space-y-1.5">
        <label
          htmlFor="programmeId"
          className="block text-sm font-semibold text-[#1A1A1A]"
        >
          Programme <span className="text-[#8B1A1A]">*</span>
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#667085]">
            <GraduationCap className="w-5 h-5" />
          </div>
          <select
            id="programmeId"
            required
            value={programmeId}
            onChange={(e) => setProgrammeId(e.target.value)}
            disabled={loadingProgrammes}
            className="w-full pl-12 pr-10 h-[56px] lg:h-[60px] bg-white border border-[#E5E5E5] rounded-xl text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#7A2F1B] focus:border-[#7A2F1B] text-base transition-all appearance-none font-medium disabled:bg-slate-100"
          >
            <option value="">
              {loadingProgrammes ? 'Loading programmes...' : 'Select your programme'}
            </option>
            {programmes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
          <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-[#667085] text-xs">
            ▼
          </div>
        </div>
      </div>

      {/* VIEW RESULT Button */}
      <button
        type="submit"
        disabled={searching}
        className="w-full h-[64px] bg-[#8B1A1A] hover:bg-[#6E140F] text-white font-bold text-base rounded-[14px] shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2.5 group focus:outline-none focus:ring-2 focus:ring-[#D4A437] focus:ring-offset-2 disabled:opacity-60 cursor-pointer mt-2"
      >
        {searching ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin text-white" />
            <span>Authenticating...</span>
          </>
        ) : (
          <>
            <span>VIEW RESULT</span>
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1.5 transition-transform duration-200" />
          </>
        )}
      </button>

      {/* Help Area */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 text-sm border-t border-[#E5E5E5]">
        <div className="text-[#667085]">
          Need Help?{' '}
          <a
            href="mailto:examination@srisriuniversity.edu.in"
            className="text-[#7A2F1B] font-semibold hover:underline"
          >
            Contact Examination Cell
          </a>
        </div>
        <a
          href="https://srisriuniversity.edu.in"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Back to CDOE Sri Sri University main website (opens in new tab)"
          className="text-[#7A2F1B] font-semibold hover:underline flex items-center gap-1 group"
        >
          <span>Back to Website</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </a>
      </div>
    </form>
  );

  return (
    <div className="min-h-screen w-full bg-[#F8F8F8]">
      {/* ==================================== */}
      {/* DESKTOP LAYOUT (Split 50% / 50%)    */}
      {/* ==================================== */}
      <div className="hidden lg:flex w-full min-h-screen">
        {/* LEFT SIDE (50%) — Pure Natural Campus Image with NO Panel Overlays */}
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

          {/* Bottom Section — Localized semi-transparent backdrop card for crystal-clear readability */}
          <div className="relative z-10 max-w-md animate-fade-up">
            <div className="bg-slate-950/75 backdrop-blur-md p-6 rounded-2xl border border-white/20 shadow-2xl text-white space-y-3">
              <span className="inline-block bg-[#D4A437] text-[#5E2214] font-extrabold text-xs uppercase tracking-widest px-3 py-1 rounded-full shadow-sm">
                RESULT PORTAL
              </span>
              <h1 className="text-3xl xl:text-4xl font-serif font-bold text-white leading-tight drop-shadow-sm">
                Access Your Results
              </h1>
              <p className="text-sm text-slate-100 font-normal leading-relaxed">
                Official Semester Examination Result Portal for ODL Students
              </p>

              <div className="pt-2 flex items-center gap-4 text-xs font-semibold text-white/95 border-t border-white/15">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#D4A437]" />
                  <span>Secure Access</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#D4A437]" />
                  <span>Official Results</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#D4A437]" />
                  <span>Instant Download</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT SIDE (50%) */}
        <div className="w-1/2 min-h-screen bg-[#F8F8F8] flex flex-col justify-between p-12">
          <div className="max-w-[480px] w-full mx-auto my-auto space-y-8 animate-fade-up">
            {/* Header Icon & Title */}
            <div className="space-y-4">
              <div className="w-14 h-14 rounded-full border-2 border-[#7A2F1B]/20 bg-[#7A2F1B]/5 text-[#7A2F1B] flex items-center justify-center shadow-xs">
                <GraduationCap className="w-7 h-7 text-[#7A2F1B]" />
              </div>
              <div>
                <span className="text-xs font-bold text-[#7A2F1B] uppercase tracking-wider block mb-1">
                  STUDENT RESULT PORTAL
                </span>
                <h2 className="text-3xl font-serif font-bold text-[#1A1A1A]">
                  Check Your Results
                </h2>
                <p className="text-sm text-[#667085] mt-1.5 leading-relaxed">
                  Enter your details below to access your semester examination result.
                </p>
              </div>
            </div>

            {/* Form */}
            {renderFormContent()}
          </div>

          {/* Footer */}
          <div className="max-w-[480px] w-full mx-auto pt-6 text-xs text-[#667085] flex items-center justify-between border-t border-[#E5E5E5]">
            <span>© CDOE Sri Sri University. All Rights Reserved.</span>
            <div className="flex items-center gap-3">
              <a href="#" className="hover:text-[#7A2F1B] transition-colors">Privacy Policy</a>
              <span>·</span>
              <a href="#" className="hover:text-[#7A2F1B] transition-colors">Terms & Conditions</a>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================== */}
      {/* MOBILE VIEW (Single Column Stack)   */}
      {/* ==================================== */}
      <div className="lg:hidden flex flex-col min-h-screen bg-[#F8F8F8]">
        {/* Top Campus Background Image Panel (280px) — Natural Image, No Panel Overlay */}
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
              RESULT PORTAL
            </span>
            <h1 className="text-xl font-serif font-bold text-white leading-tight">Access Your Results</h1>
            <p className="text-[11px] text-slate-100 font-light">Official Semester Examination Result Portal</p>
          </div>
        </div>

        {/* Below Image: White Rounded Card (Radius 24px) */}
        <div className="relative -mt-6 bg-white rounded-t-[24px] p-6 sm:p-8 flex-1 shadow-xl border-t border-[#E5E5E5] space-y-6 max-w-lg mx-auto w-full animate-fade-up">
          {/* Header Icon & Title */}
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-full border-2 border-[#7A2F1B]/20 bg-[#7A2F1B]/5 text-[#7A2F1B] flex items-center justify-center">
              <GraduationCap className="w-6 h-6 text-[#7A2F1B]" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-[#7A2F1B] uppercase tracking-wider block mb-0.5">
                STUDENT RESULT PORTAL
              </span>
              <h2 className="text-2xl font-serif font-bold text-[#1A1A1A]">
                Check Your Results
              </h2>
              <p className="text-xs text-[#667085] mt-1">
                Enter your details below to access your semester examination result.
              </p>
            </div>
          </div>

          {/* Form Content */}
          {renderFormContent()}

          {/* Mobile Footer */}
          <div className="pt-6 text-center text-xs text-[#667085] border-t border-[#E5E5E5] space-y-2">
            <div>© CDOE Sri Sri University. All Rights Reserved.</div>
            <div className="flex justify-center gap-3">
              <a href="#" className="hover:text-[#7A2F1B]">Privacy Policy</a>
              <span>·</span>
              <a href="#" className="hover:text-[#7A2F1B]">Terms & Conditions</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
