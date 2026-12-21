'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Upload,
  Layers,
  ArrowRight,
  Loader2,
  FileCheck,
  RefreshCw,
  Download,
  BookOpen,
} from 'lucide-react';

interface ProgrammeItem {
  id: string;
  code: string;
  name: string;
}

interface DetectedCourse {
  courseCode: string;
  courseTitle: string;
  credits: number;
  assignmentCol?: string;
  endTermCol?: string;
  totalCol?: string;
  status: 'READY' | 'WARNING' | 'NEEDS_CREDITS';
  note?: string;
}

interface InspectionData {
  filename: string;
  sheetNames: string[];
  selectedSheet: string;
  isMultiCourseLayout: boolean;
  totalRows: number;
  studentRowsCount: number;
  detectedCourses: DetectedCourse[];
  studentMetaCols: {
    regNumberCol: string;
    rollNumberCol: string;
    studentNameCol: string;
    dobCol?: string;
  };
  headers: string[];
  detected: {
    semester?: string;
    examSession?: string;
    batch?: string;
    programmeTitle?: string;
    programmeCode?: string;
    isBacklog: boolean;
  };
  layoutProblems: string[];
}

interface ValidationIssue {
  row: number;
  regNumber?: string;
  studentName?: string;
  courseCode?: string;
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

interface ValidationData {
  filename: string;
  totalRows: number;
  validRowsCount: number;
  studentCount: number;
  courseCount: number;
  issues: ValidationIssue[];
  isValid: boolean;
  viewType: 'MARKS' | 'GRADE_CARD';
  missingDobCount: number;
  newStudentsMissingDob: number;
  existingResults: number;
  previewRows: Array<{
    rowNumber: number;
    regNumber: string;
    rollNumber: string;
    studentName: string;
    dob: string;
    programmeCode: string;
    courseCode: string;
    courseTitle: string;
    credits: number;
    internalMarks: number | null;
    externalMarks: number | null;
    totalMarks: number | null;
    remarks?: string | null;
    assignmentGrade: string;
    endTermGrade: string;
    finalGrade: string;
    gradePoint: number | null;
    carriedForward?: boolean;
    status: string;
  }>;
  changeSummary?: { changedStudents: number; newStudents: number; totalChanges: number };
  changes?: Array<{ regNumber: string; studentName: string; courseCode: string; kind: 'changed' | 'added' | 'removed'; before: string; after: string }>;
}

export default function AdminResultUploadPage() {
  const router = useRouter();

  // Active DB Programmes
  const [programmes, setProgrammes] = useState<ProgrammeItem[]>([]);
  const [loadingProgrammes, setLoadingProgrammes] = useState(true);

  // Step Tracker
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1: File
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [inspectionData, setInspectionData] = useState<InspectionData | null>(null);

  // Step 2: Metadata & Course Credits Map
  const [programmeCode, setProgrammeCode] = useState('');
  const [semester, setSemester] = useState('I');
  const [academicSession, setAcademicSession] = useState('2025-26');
  const [examSession, setExamSession] = useState('');
  const [batch, setBatch] = useState('');
  const [examType, setExamType] = useState('REGULAR');
  const viewType = 'GRADE_CARD';
  const [courseCreditsMap, setCourseCreditsMap] = useState<Record<string, number>>({});

  // Step 3: Validation
  const [validating, setValidating] = useState(false);
  const [validationData, setValidationData] = useState<ValidationData | null>(null);

  // Step 4: Import & Overwrite
  const [importing, setImporting] = useState(false);
  const [duplicateModal, setDuplicateModal] = useState<{ open: boolean; message: string; count: number }>({
    open: false,
    message: '',
    count: 0,
  });

  // Fetch active programmes from database
  useEffect(() => {
    async function fetchProgrammes() {
      try {
        const res = await fetch('/api/programmes');
        const data = await res.json();
        if (data.success && Array.isArray(data.programmes)) {
          setProgrammes(data.programmes);
          if (data.programmes.length > 0) {
            setProgrammeCode(data.programmes[0].code);
          }
        }
      } catch (err) {
        console.error('Failed to load programmes:', err);
      } finally {
        setLoadingProgrammes(false);
      }
    }
    fetchProgrammes();
  }, []);

  // Handle File Selection & Trigger Inspection
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setSelectedFile(file);
    setInspecting(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('action', 'INSPECT');

      const res = await fetch('/api/admin/results/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        alert(data.error || 'Failed to analyze spreadsheet.');
        setInspecting(false);
        return;
      }

      const inspectRes: InspectionData = data.data;
      if (!inspectRes.isMultiCourseLayout) {
        alert(inspectRes.layoutProblems[0] || 'This does not look like a COE marks sheet.');
        return;
      }
      setInspectionData(inspectRes);
      setValidationData(null);

      // Pre-fill from the sheet title; the admin confirms in step 2
      const d = inspectRes.detected;
      if (d.semester) setSemester(d.semester);
      if (d.examSession) setExamSession(d.examSession);
      if (d.batch) setBatch(d.batch);
      setExamType(d.isBacklog ? 'BACKLOG' : 'REGULAR');
      if (d.programmeCode) setProgrammeCode(d.programmeCode);

      // Credits already on record for known courses, otherwise 4
      const initialCredits: Record<string, number> = {};
      inspectRes.detectedCourses.forEach((c) => {
        initialCredits[c.courseCode] = c.credits;
      });
      setCourseCreditsMap(initialCredits);

      setStep(2);
    } catch (err) {
      alert('Failed to inspect file.');
    } finally {
      setInspecting(false);
    }
  };

  // Run Validation (Step 2 -> Step 3)
  const handleRunValidation = async () => {
    if (!selectedFile || !inspectionData) return;
    setValidating(true);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('action', 'VALIDATE');
      formData.append('sheetName', inspectionData.selectedSheet);
      formData.append(
        'metadata',
        JSON.stringify({
          programmeCode,
          semester,
          academicSession,
          examSession,
          viewType,
          batch,
          examType,
        })
      );
      formData.append('creditsMap', JSON.stringify(courseCreditsMap));

      const res = await fetch('/api/admin/results/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        alert(data.error || 'Validation failed.');
        setValidating(false);
        return;
      }

      setValidationData(data.data);
      setStep(3);
    } catch (err) {
      alert('Validation request failed.');
    } finally {
      setValidating(false);
    }
  };

  // Run Transactional Import (Step 3/4 -> Database)
  const handleConfirmImport = async (overwrite: boolean = false) => {
    if (!selectedFile || !inspectionData || !validationData) return;
    setImporting(true);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('action', 'IMPORT');
      formData.append('sheetName', inspectionData.selectedSheet);
      formData.append(
        'metadata',
        JSON.stringify({
          programmeCode,
          semester,
          academicSession,
          examSession,
          viewType,
          batch,
          examType,
        })
      );
      formData.append('creditsMap', JSON.stringify(courseCreditsMap));
      if (overwrite) formData.append('overwrite', 'true');

      const res = await fetch('/api/admin/results/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      // Check Duplicate Modal
      if (data.hasExisting && !overwrite) {
        setDuplicateModal({
          open: true,
          message: data.message,
          count: data.existingCount,
        });
        setImporting(false);
        return;
      }

      if (!res.ok || !data.success) {
        alert(data.error || 'Import failed.');
        setImporting(false);
        return;
      }

      setDuplicateModal({ open: false, message: '', count: 0 });
      router.push('/admin/results/batches');
      router.refresh();
    } catch (err) {
      alert('Transaction import error.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Banner Header */}
      <div className="flex justify-between items-center bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#C99A2E]">
            EXCEL MARKSHEET PIPELINE
          </span>
          <h1 className="text-2xl font-serif font-bold text-[#7B241C] mt-0.5">
            Import Examination Results
          </h1>
          <p className="text-xs text-slate-500 font-sans mt-0.5">
            Production Excel (.xlsx/.xls) result ingestion engine with multi-course detection and atomic database transactions.
          </p>
        </div>

        <a
          href="/templates/SSU_COE_Marks_Template.xlsx"
          download
          className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-4 py-2.5 rounded-xl border border-slate-300 shadow-xs transition-colors shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#7B241C]" />
          Download Marks Sheet Template
        </a>
      </div>

      {/* Progress Steps Header */}
      <div className="grid grid-cols-4 gap-2 bg-white p-3 rounded-xl border border-slate-200 shadow-xs text-center text-xs font-bold">
        <div className={`p-2.5 rounded-lg flex items-center justify-center gap-2 ${step === 1 ? 'bg-[#7B241C] text-white' : 'bg-slate-50 text-slate-600'}`}>
          <span>1. Upload File</span>
        </div>
        <div className={`p-2.5 rounded-lg flex items-center justify-center gap-2 ${step === 2 ? 'bg-[#7B241C] text-white' : 'bg-slate-50 text-slate-600'}`}>
          <span>2. Course Mapping & Credits</span>
        </div>
        <div className={`p-2.5 rounded-lg flex items-center justify-center gap-2 ${step === 3 ? 'bg-[#7B241C] text-white' : 'bg-slate-50 text-slate-600'}`}>
          <span>3. Validation & Issues</span>
        </div>
        <div className={`p-2.5 rounded-lg flex items-center justify-center gap-2 ${step === 4 ? 'bg-[#7B241C] text-white' : 'bg-slate-50 text-slate-600'}`}>
          <span>4. Preview & Confirm</span>
        </div>
      </div>

      {/* STEP 1: FILE SELECTION */}
      {step === 1 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-[#7B241C]/10 text-[#7B241C] flex items-center justify-center mx-auto border border-[#7B241C]/20">
            <FileSpreadsheet className="w-8 h-8" />
          </div>

          <div>
            <h3 className="text-xl font-serif font-bold text-[#171A21]">Upload University Excel Marksheet</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Upload the official university mark sheet (.xlsx, .xls, or .csv). Multi-course header structures are auto-detected without manual column renaming.
            </p>
          </div>

          <div className="max-w-md mx-auto border-2 border-dashed border-slate-300 hover:border-[#7B241C] rounded-2xl p-8 bg-slate-50 transition-colors">
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              id="file-upload"
              className="hidden"
            />
            <label htmlFor="file-upload" className="cursor-pointer flex flex-col items-center gap-3">
              <Upload className="w-8 h-8 text-[#7B241C]" />
              <span className="text-xs font-bold text-slate-700">Click to select .xlsx / .xls / .csv file</span>
              <span className="text-[11px] text-slate-400">Upload the COE marks sheet as received ("... Marks ... For COE.xlsx")</span>
            </label>
          </div>

          {inspecting && (
            <div className="flex items-center justify-center gap-2 text-xs font-bold text-[#7B241C]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Analyzing workbook structure and course columns...</span>
            </div>
          )}
        </div>
      )}

      {/* STEP 2: METADATA & COURSE CREDITS MAPPING */}
      {step === 2 && inspectionData && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
          <div className="flex justify-between items-center border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-serif font-bold text-lg text-[#7B241C] flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#C99A2E]" /> Step 2: Batch Metadata & Course Credits
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                File: <strong className="font-mono text-slate-800">{inspectionData.filename}</strong> (Sheet: <strong className="font-mono">{inspectionData.selectedSheet}</strong> | {inspectionData.studentRowsCount} Student Rows Detected)
              </p>
            </div>

            <button
              onClick={() => setStep(1)}
              className="text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              ← Choose Different File
            </button>
          </div>

          {inspectionData.detected.programmeTitle && (
            <p className="text-xs text-slate-600">
              Sheet title: <strong>{inspectionData.detected.programmeTitle}</strong>
              {inspectionData.detected.isBacklog && <strong className="text-amber-700"> · Backlog sheet: blank marks are carried from the reference (previous exam) columns</strong>}
              . Check the details below before validating.
            </p>
          )}
          {inspectionData.layoutProblems.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-900 space-y-1">
              {inspectionData.layoutProblems.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          )}

          {/* Metadata Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
            {/* Programme Dropdown */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 uppercase">Programme *</label>
              <select
                value={programmeCode}
                onChange={(e) => setProgrammeCode(e.target.value)}
                disabled={loadingProgrammes}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#7B241C]"
              >
                <option value="">— Select programme —</option>
                {programmes.map((p) => (
                  <option key={p.id} value={p.code}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Academic Session */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 uppercase">Academic Session *</label>
              <input
                type="text"
                value={academicSession}
                onChange={(e) => setAcademicSession(e.target.value)}
                placeholder="e.g. 2025-26"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#7B241C]"
              />
            </div>

            {/* Examination Session */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 uppercase">Exam Session *</label>
              <input
                type="text"
                value={examSession}
                onChange={(e) => setExamSession(e.target.value)}
                placeholder="e.g. January 2026"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#7B241C]"
              />
            </div>

            {/* Semester */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 uppercase">Semester *</label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#7B241C]"
              >
                <option value="I">Semester I</option>
                <option value="II">Semester II</option>
                <option value="III">Semester III</option>
                <option value="IV">Semester IV</option>
                <option value="V">Semester V</option>
                <option value="VI">Semester VI</option>
                <option value="VII">Semester VII</option>
                <option value="VIII">Semester VIII</option>
              </select>
            </div>

            {/* Batch */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 uppercase">Batch *</label>
              <input
                type="text"
                value={batch}
                onChange={(e) => setBatch(e.target.value)}
                placeholder="e.g. August 2025"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#7B241C]"
              />
            </div>

            {/* Examination Type */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 uppercase">Examination Type *</label>
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#7B241C]"
              >
                <option value="REGULAR">Regular</option>
                <option value="BACKLOG">Backlog</option>
                <option value="SUPPLEMENTARY">Supplementary</option>
                <option value="IMPROVEMENT">Improvement</option>
              </select>
            </div>
          </div>

          {/* Detected Courses Mapping Table */}
          <div className="space-y-3">
            <h4 className="font-serif font-bold text-sm text-[#7B241C] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#C99A2E]" /> Detected Course Groups ({inspectionData.detectedCourses.length} Courses Found)
            </h4>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#7B241C] text-white font-semibold uppercase">
                  <tr>
                    <th className="p-3 border-b border-[#C99A2E]">Course Code</th>
                    <th className="p-3 border-b border-[#C99A2E]">Course Title</th>
                    <th className="p-3 border-b border-[#C99A2E] text-center">Assignment Col</th>
                    <th className="p-3 border-b border-[#C99A2E] text-center">End Term Col</th>
                    <th className="p-3 border-b border-[#C99A2E] text-center">Total Col</th>
                    <th className="p-3 border-b border-[#C99A2E] text-center">Credits (Editable)</th>
                    <th className="p-3 border-b border-[#C99A2E] text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {inspectionData.detectedCourses.map((c) => (
                    <tr key={c.courseCode} className="hover:bg-slate-50">
                      <td className="p-3 font-mono font-bold text-[#7B241C]">{c.courseCode}</td>
                      <td className="p-3 font-semibold text-slate-900">{c.courseTitle}</td>
                      <td className="p-3 text-center text-slate-500 font-mono">{c.assignmentCol}</td>
                      <td className="p-3 text-center text-slate-500 font-mono">{c.endTermCol}</td>
                      <td className="p-3 text-center text-slate-500 font-mono">{c.totalCol}</td>
                      <td className="p-3 text-center">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="40"
                          value={courseCreditsMap[c.courseCode] ?? 4}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setCourseCreditsMap({ ...courseCreditsMap, [c.courseCode]: Number.isFinite(val) && val >= 0 ? val : 0 });
                          }}
                          className="w-16 px-2 py-1 bg-slate-50 border border-slate-300 rounded text-center font-mono font-bold text-[#7B241C] focus:outline-none focus:ring-2 focus:ring-[#7B241C]"
                        />
                      </td>
                      <td className="p-3 text-center">
                        <span
                          title={c.note}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            c.status === 'READY' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-rose-100 text-rose-800 border-rose-300'
                          }`}
                        >
                          {c.status === 'READY' ? 'READY' : 'CHECK'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              onClick={handleRunValidation}
              disabled={validating || !programmeCode || !examSession.trim() || !batch.trim() || !academicSession.trim()}
              className="bg-[#7B241C] hover:bg-[#641A12] disabled:opacity-50 text-white font-bold text-xs px-6 py-3 rounded-xl shadow-md flex items-center gap-2"
            >
              {validating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Validating Spreadsheet...
                </>
              ) : (
                <>
                  <span>Run Validation Checks</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: VALIDATION & ISSUES SUMMARY */}
      {step === 3 && validationData && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
          <div className="flex justify-between items-center border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-serif font-bold text-lg text-[#7B241C] flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-[#C99A2E]" /> Step 3: Validation Summary & Issues Log
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Processed {validationData.studentCount} Students across {validationData.courseCount} Course Columns ({validationData.validRowsCount} Result Records Generated)
              </p>
            </div>

            <button onClick={() => setStep(2)} className="text-xs font-bold text-slate-500 hover:text-slate-800">
              ← Edit Metadata & Mapping
            </button>
          </div>

          {/* Validation Metrics Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-2xl font-serif font-bold text-slate-900">{validationData.studentCount}</span>
              <span className="text-xs text-slate-500 block font-semibold mt-1">Students Detected</span>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-2xl font-serif font-bold text-[#7B241C]">{validationData.courseCount}</span>
              <span className="text-xs text-slate-500 block font-semibold mt-1">Courses Mapped</span>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-2xl font-serif font-bold text-emerald-600">{validationData.validRowsCount}</span>
              <span className="text-xs text-slate-500 block font-semibold mt-1">Result Entries</span>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className={`text-2xl font-serif font-bold ${!validationData.isValid ? 'text-rose-600' : 'text-emerald-600'}`}>
                {validationData.issues.filter((i) => i.severity === 'error').length}
              </span>
              <span className="text-xs text-slate-500 block font-semibold mt-1">
                Errors ({validationData.issues.filter((i) => i.severity === 'warning').length} warnings)
              </span>
            </div>
          </div>

          {/* Detailed Issues Table */}
          {validationData.issues.length > 0 && (
            <div className="space-y-3">
              <h4 className="font-serif font-bold text-sm text-amber-800 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" /> Granular Issue Log
              </h4>

              <div className="max-h-60 overflow-y-auto border border-amber-200 rounded-xl bg-amber-50/50">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-amber-100 text-amber-900 font-semibold uppercase">
                    <tr>
                      <th className="p-2.5 border-b border-amber-200">Row</th>
                      <th className="p-2.5 border-b border-amber-200">Student Name</th>
                      <th className="p-2.5 border-b border-amber-200">Reg Number</th>
                      <th className="p-2.5 border-b border-amber-200">Course</th>
                      <th className="p-2.5 border-b border-amber-200">Type</th>
                      <th className="p-2.5 border-b border-amber-200">Specific Issue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-200 text-amber-950 font-sans">
                    {[...validationData.issues]
                      .sort((a, b) => (a.severity === b.severity ? a.row - b.row : a.severity === 'error' ? -1 : 1))
                      .map((iss, idx) => (
                      <tr key={idx} className={iss.severity === 'error' ? 'bg-rose-50 text-rose-900' : 'hover:bg-amber-100/50'}>
                        <td className="p-2.5 font-mono font-bold">{iss.row || '—'}</td>
                        <td className="p-2.5 font-semibold">{iss.studentName || '—'}</td>
                        <td className="p-2.5 font-mono">{iss.regNumber || '—'}</td>
                        <td className="p-2.5 font-mono font-bold text-[#7B241C]">{iss.courseCode || '—'}</td>
                        <td className="p-2.5 font-mono text-xs font-bold">{iss.severity === 'error' ? 'ERROR' : 'warning'}</td>
                        <td className="p-2.5 font-medium">{iss.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {validationData.existingResults > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-3 bg-amber-100 text-amber-900 font-bold text-sm">
                <AlertTriangle className="w-4 h-4" />
                {validationData.existingResults} student(s) already have results for this semester — importing will overwrite them
              </div>
              {validationData.changeSummary && validationData.changeSummary.totalChanges > 0 ? (
                <div className="p-4 space-y-2 text-xs">
                  <p className="text-amber-900">
                    <strong>{validationData.changeSummary.totalChanges}</strong> mark change(s) across{' '}
                    <strong>{validationData.changeSummary.changedStudents}</strong> student(s)
                    {validationData.changeSummary.newStudents > 0 && (
                      <> · <strong>{validationData.changeSummary.newStudents}</strong> new student(s)</>
                    )}
                    . Review before confirming:
                  </p>
                  <div className="max-h-72 overflow-auto rounded-lg border border-amber-200 bg-white">
                    <table className="w-full text-left">
                      <thead className="text-slate-500 uppercase text-[10px] bg-slate-50 sticky top-0">
                        <tr>
                          <th className="px-3 py-1.5">Reg No.</th>
                          <th className="px-3 py-1.5">Course</th>
                          <th className="px-3 py-1.5">Change</th>
                          <th className="px-3 py-1.5">Current</th>
                          <th className="px-3 py-1.5">New</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {validationData.changes?.map((c, i) => (
                          <tr key={i}>
                            <td className="px-3 py-1.5 font-mono font-bold text-ssu-navy">{c.regNumber}</td>
                            <td className="px-3 py-1.5 font-mono">{c.courseCode}</td>
                            <td className="px-3 py-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  c.kind === 'added'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : c.kind === 'removed'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {c.kind}
                              </span>
                            </td>
                            <td className="px-3 py-1.5 text-rose-700 line-through font-mono">{c.before}</td>
                            <td className="px-3 py-1.5 text-emerald-800 font-bold font-mono">{c.after}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {validationData.changeSummary.totalChanges > (validationData.changes?.length || 0) && (
                    <p className="text-slate-500">Showing the first {validationData.changes?.length} changes.</p>
                  )}
                </div>
              ) : (
                <p className="px-4 py-3 text-xs text-slate-600">
                  The marks in this file match what is already stored — re-importing will not change any marks.
                </p>
              )}
            </div>
          )}

          {validationData.newStudentsMissingDob > 0 && (
            <p className="text-xs bg-amber-50 border border-amber-200 rounded-xl p-3 text-amber-900">
              {validationData.newStudentsMissingDob} new student(s) have no date of birth. You can import now, then upload their
              dates of birth under <strong>Students</strong> before publishing; until then they cannot log in.
            </p>
          )}

          <div className="flex justify-end items-center gap-3 pt-4 border-t border-slate-200">
            {!validationData.isValid && (
              <span className="text-xs font-bold text-rose-700">Correct the errors in the Excel file and upload it again.</span>
            )}
            <button
              onClick={() => setStep(4)}
              disabled={!validationData.isValid}
              className="disabled:opacity-40 disabled:cursor-not-allowed bg-[#7B241C] hover:bg-[#641A12] text-white font-bold text-xs px-6 py-3 rounded-xl shadow-md flex items-center gap-2"
            >
              <span>Proceed to Preview & Confirm</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: PREVIEW & CONFIRM TRANSACTIONAL IMPORT */}
      {step === 4 && validationData && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
          <div className="flex justify-between items-center border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-serif font-bold text-lg text-[#7B241C] flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" /> Step 4: Preview Results & Confirm Atomic Import
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Preview of the first 50 result records. Nothing is visible to students until you publish the batch. Clicking Confirm executes an atomic database transaction.
              </p>
            </div>

            <button onClick={() => setStep(3)} className="text-xs font-bold text-slate-500 hover:text-slate-800">
              ← Back to Validation
            </button>
          </div>

          {/* Preview Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#7B241C] text-white font-semibold uppercase">
                <tr>
                  <th className="p-3 border-b border-[#C99A2E]">Reg Number</th>
                  <th className="p-3 border-b border-[#C99A2E]">Student Name</th>
                  <th className="p-3 border-b border-[#C99A2E]">Course</th>
                  <th className="p-3 border-b border-[#C99A2E] text-center">Credits</th>
                  <th className="p-3 border-b border-[#C99A2E] text-center">Assignment</th>
                  <th className="p-3 border-b border-[#C99A2E] text-center">End Term</th>
                  <th className="p-3 border-b border-[#C99A2E] text-center">Final Grade</th>
                  <th className="p-3 border-b border-[#C99A2E] text-center">Grade Point</th>
                  <th className="p-3 border-b border-[#C99A2E] text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-sans">
                {validationData.previewRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="p-3 font-mono font-bold text-[#7B241C]">{row.regNumber}</td>
                    <td className="p-3 font-semibold text-slate-900">{row.studentName}</td>
                    <td className="p-3 font-mono font-bold text-slate-800">{row.courseCode}</td>
                    <td className="p-3 text-center font-mono">{row.credits}</td>
                    <td className="p-3 text-center font-mono">
                      {row.assignmentGrade} <span className="text-slate-400">({row.internalMarks ?? '—'})</span>
                    </td>
                    <td className="p-3 text-center font-mono">
                      {row.endTermGrade} <span className="text-slate-400">({row.externalMarks ?? '—'})</span>
                    </td>
                    <td className="p-3 text-center font-bold text-[#7B241C]">{row.finalGrade || '—'}</td>
                    <td className="p-3 text-center font-mono">{row.gradePoint ?? '—'}</td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          row.status.toUpperCase() === 'PASS'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : row.status.toUpperCase() === 'FAIL'
                            ? 'bg-rose-100 text-rose-800 border border-rose-300'
                            : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-between items-center pt-4 border-t border-slate-200">
            <span className="text-xs text-slate-500">
              ⚡ Database Transaction Guard Active (All or Nothing Atomic Import)
            </span>

            <button
              onClick={() => handleConfirmImport(false)}
              disabled={importing}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-8 py-3.5 rounded-xl shadow-lg flex items-center gap-2 cursor-pointer"
            >
              {importing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" /> Executing Transactional Import...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-200" />
                  <span>CONFIRM & IMPORT RESULTS</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* DUPLICATE DETECTION / OVERWRITE MODAL */}
      {duplicateModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-fade-up">
            <div className="p-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto border border-amber-300">
                <AlertTriangle className="w-7 h-7" />
              </div>

              <div>
                <h3 className="font-serif font-bold text-lg text-slate-900">
                  Existing Result Records Detected
                </h3>
                <p className="text-xs text-slate-600 mt-2 font-sans leading-relaxed">
                  {duplicateModal.message}
                </p>
              </div>

              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  onClick={() => setDuplicateModal({ open: false, message: '', count: 0 })}
                  className="px-4 py-2.5 rounded-lg text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleConfirmImport(true)}
                  disabled={importing}
                  className="px-5 py-2.5 rounded-lg text-xs font-bold text-white bg-[#7B241C] hover:bg-[#641A12] shadow-sm flex items-center gap-1.5"
                >
                  {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Update & Overwrite
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
