import { LogOut } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../state/AuthContext.jsx';

export default function Layout({ children }) {
  const { user, signOut } = useAuth();

  return (
    <div className="min-h-screen bg-[#f6f7f9]">
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-base font-semibold text-slate-950">
            نظام إدارة العمليات
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-500 sm:inline">{user?.email}</span>
            <NavLink className="rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-100" to="/">
              المشاريع
            </NavLink>
            <button className="rounded-md p-2 text-slate-600 hover:bg-slate-100" onClick={signOut}>
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
