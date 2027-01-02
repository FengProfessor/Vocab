import type { ReactNode } from 'react';
import { AdminNavBar } from '@/components/admin/AdminNavBar';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 flex flex-col">
      <AdminNavBar />
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
