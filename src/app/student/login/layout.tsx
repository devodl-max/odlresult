import React from 'react';

export default function StudentLoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-[#F8F8F8] overflow-y-auto font-sans antialiased text-[#1A1A1A]">
      {children}
    </div>
  );
}
