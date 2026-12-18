import React from 'react';

export interface StudentInfoProps {
  studentName: string;
  regNumber: string;
  rollNumber: string;
  programmeName: string;
  batch?: string;
  semester?: string;
  academicSession?: string;
  examSession?: string;
  examType?: string;
}

export function StudentInfo({
  studentName,
  regNumber,
  rollNumber,
  programmeName,
  batch,
  semester,
  academicSession,
  examSession,
  examType,
}: StudentInfoProps) {
  // Filter only defined / provided fields
  const fields = [
    { label: 'Student Name', value: studentName, isName: true },
    { label: 'Registration Number', value: regNumber, isMono: true },
    { label: 'Roll Number', value: rollNumber, isMono: true },
    { label: 'Programme', value: programmeName },
    ...(batch ? [{ label: 'Batch', value: batch }] : []),
    ...(academicSession ? [{ label: 'Academic Session', value: academicSession }] : []),
    ...(examSession ? [{ label: 'Examination Session', value: examSession }] : []),
    ...(examType ? [{ label: 'Examination Type', value: examType }] : []),
  ];

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden mb-6">
      <div className="bg-ssu-navy text-white px-6 py-3 border-b border-ssu-gold flex justify-between items-center">
        <h3 className="font-serif font-bold text-lg text-white">Student Details</h3>
        {semester && (
          <span className="bg-ssu-gold text-ssu-navy font-sans font-bold text-xs px-2.5 py-1 rounded">
            SEMESTER – {semester}
          </span>
        )}
      </div>

      <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-4 gap-x-6 text-sm">
        {fields.map((field) => (
          <div key={field.label}>
            <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {field.label}
            </span>
            <span
              className={`block mt-0.5 ${
                field.isName
                  ? 'font-semibold text-slate-900 text-base'
                  : field.isMono
                  ? 'font-mono font-medium text-slate-800'
                  : 'font-medium text-slate-800'
              }`}
            >
              {field.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
