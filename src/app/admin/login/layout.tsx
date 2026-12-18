import React from 'react';

export default function AdminLoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-[#F8F9FB] overflow-y-auto font-sans antialiased text-[#171A21]">
      {children}
    </div>
  );
}
