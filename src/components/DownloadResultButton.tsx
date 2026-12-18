'use client';

import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';

export function DownloadResultButton() {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const response = await fetch('/api/student/download-result');

      if (!response.ok) {
        let errorMsg = 'Could not download result document at this time.';
        try {
          const errData = await response.json();
          if (errData.error) errorMsg = errData.error;
        } catch (_) {}
        alert(errorMsg);
        setDownloading(false);
        return;
      }

      let filename = 'SSU_Latest_Result.pdf';
      const disposition = response.headers.get('Content-Disposition');
      if (disposition) {
        const match = disposition.match(/filename="?([^";\n]+)"?/);
        if (match && match[1]) {
          filename = match[1].trim();
        }
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (err) {
      alert('Could not download result at this time. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="pt-6 border-t border-slate-200 flex justify-center sm:justify-end">
      <button
        onClick={handleDownload}
        disabled={downloading}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#603020] hover:bg-[#4A2518] text-white font-bold text-sm px-8 py-3.5 rounded-xl shadow-md hover:shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:ring-offset-2 disabled:opacity-50 cursor-pointer uppercase tracking-wider"
      >
        {downloading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
            Generating Result PDF...
          </>
        ) : (
          <>
            <Download className="w-4 h-4 text-[#D4AF37]" />
            Download Result
          </>
        )}
      </button>
    </div>
  );
}
