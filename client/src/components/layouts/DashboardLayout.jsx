import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, LayoutDashboard,
  Users, BookOpen, Award, Image, FileText, Settings, School, ClipboardList, Database, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import BackButton from '../common/BackButton';
import SchoolBrand from '../common/SchoolBrand';
import StaffHeaderActions from './StaffHeaderActions';

const navByRole = {
  admin: [
    { to: '/dashboard/view', icon: Database, label: 'Admin View Page' },
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/dashboard/users', icon: Users, label: 'Users' },
    { to: '/dashboard/classes', icon: School, label: 'Classes' },
    { to: '/dashboard/students', icon: Users, label: 'Students' },
    { to: '/dashboard/academic', icon: BookOpen, label: 'Academic Years' },
    { to: '/dashboard/academics', icon: Upload, label: 'Kanchi Reads' },
    { to: '/dashboard/skills', icon: Award, label: 'Skill Areas' },
    { to: '/dashboard/assessments', icon: ClipboardList, label: 'Assessments' },
    { to: '/dashboard/competitions', icon: Award, label: 'Competitions' },
    { to: '/dashboard/gallery', icon: Image, label: 'Gallery' },
    { to: '/dashboard/reports', icon: FileText, label: 'Reports' },
    { to: '/dashboard/settings', icon: Settings, label: 'Settings' },
  ],
  class_teacher: [
    { to: '/dashboard/view', icon: Database, label: 'Class Teacher View Page' },
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/dashboard/students', icon: Users, label: 'My Students' },
    { to: '/dashboard/assessments', icon: ClipboardList, label: 'Assessments' },
    { to: '/dashboard/competitions', icon: Award, label: 'Competitions' },
    { to: '/dashboard/gallery', icon: Image, label: 'Gallery' },
    { to: '/dashboard/reports', icon: FileText, label: 'Reports' },
    { to: '/dashboard/academics', icon: Upload, label: 'Kanchi Reads' },
  ],
  skill_teacher: [
    { to: '/dashboard/view', icon: Database, label: 'Skills Teacher View Page' },
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/dashboard/assessments', icon: ClipboardList, label: 'Assessments' },
    { to: '/dashboard/competitions', icon: Award, label: 'Competitions' },
    { to: '/dashboard/gallery', icon: Image, label: 'Gallery' },
    { to: '/dashboard/academics', icon: Upload, label: 'Kanchi Reads' },
  ],
};

export default function DashboardLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user } = useAuth();
  const location = useLocation();

  const navItems = navByRole[user?.role] || [];
  const currentPath = location.pathname.replace(/\/+$/, '') || '/';
  const isDashboardHome = currentPath === '/dashboard' || currentPath === '/dashboard/manage';

  const isItemActive = (to) => {
    if (to === '/dashboard/view') {
      return location.pathname === '/dashboard/view' || location.pathname === '/dashboard/records';
    }
    if (to === '/dashboard') {
      return location.pathname === '/dashboard' || location.pathname === '/dashboard/manage';
    }
    return location.pathname === to;
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 text-white flex flex-col transition-transform duration-200 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:relative lg:translate-x-0`}
        style={{
          backgroundColor: '#0F172A',
          backgroundImage: 'none',
        }}
      >
        <div className="relative flex flex-col items-center gap-2 px-4 py-4 border-b border-slate-700">
          <SchoolBrand size="sidebar" align="center" />
          <button className="absolute right-3 top-3 lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5">
          {navItems.map(({ to, icon: Icon, label }) => {
            const active = isItemActive(to);
            return (
              <Link key={to} to={to} onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  active
                    ? 'bg-[#1E3A5F] text-white font-medium'
                    : 'bg-transparent text-white hover:bg-[#1E3A5F] hover:text-white'
                }`}>
                <Icon size={17} />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>

      {sidebarOpen && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-gradient-to-r from-slate-900 via-slate-800 to-primary text-white px-4 sm:px-6 h-14 flex items-center justify-between flex-shrink-0">
          <button className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100" onClick={() => setSidebarOpen(true)}>
            <Menu size={20} />
          </button>
          <div className="flex-1 lg:flex-none" />
          <StaffHeaderActions />
        </header>
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!isDashboardHome && (
            <div className="mb-4">
              <BackButton fallbackTo="/dashboard" />
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
