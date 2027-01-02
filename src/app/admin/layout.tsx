import type { ReactNode } from 'react';
import { AdminNavBar } from '@/components/admin/AdminNavBar';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-svh bg-[#F2F1EC] dark:bg-[#111110] font-sans text-[#141413] dark:text-[#F4F3EE] flex flex-col overflow-x-clip">
      <AdminNavBar />
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
