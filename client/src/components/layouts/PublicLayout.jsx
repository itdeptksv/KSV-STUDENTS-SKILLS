import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, GraduationCap, LayoutDashboard, LogOut } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { PageLoader } from '../common/Spinner';
import toast from 'react-hot-toast';
import ExpandedTabs from './ExpandedTabs';

const roleBadges = {
  admin: { label: 'Admin', color: 'bg-blue-600 text-white' },
  class_teacher: { label: 'Class Teacher', color: 'bg-teal-600 text-white' },
  skill_teacher: { label: 'Skills Teacher', color: 'bg-purple-600 text-white' },
};

export default function PublicLayout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout, loading } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return <PageLoader />;
  }

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully');
    navigate('/login', { replace: true });
  };

  const roleInfo = user ? roleBadges[user.role] || { label: 'Staff', color: 'bg-slate-600 text-white' } : null;

  return (
    <div className="min-h-screen flex flex-col">
      <nav className="bg-[#1e3a5f] text-white sticky top-0 z-40 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 h-16 md:h-20">
            <Link to="/home" className="flex items-center gap-2 font-bold text-lg md:text-xl flex-shrink-0">
              <GraduationCap size={24} className="text-teal-400" />
              <span className="hidden sm:inline">KSV Skill Sets</span>
              <span className="sm:hidden">KSV</span>
            </Link>

            <div className="hidden md:flex flex-1 min-w-0 justify-center">
              <ExpandedTabs />
            </div>

            <div className="flex items-center gap-3 md:gap-4 flex-shrink-0 ml-auto">
              {user ? (
                <div className="hidden lg:flex items-center gap-3 pl-3 md:pl-4 border-l border-white/20">
                  <div className="text-right">
                    <p className="text-xs font-semibold text-white leading-tight">{user.name}</p>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${roleInfo.color}`}>
                      {roleInfo.label}
                    </span>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                    title="Logout"
                  >
                    <LogOut size={16} />
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  className="hidden sm:inline-block bg-teal-500 hover:bg-teal-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium transition-colors"
                >
                  Login
                </Link>
              )}
              <button className="md:hidden p-2 rounded-lg hover:bg-white/10" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
                {menuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
        </div>

        <div className="md:hidden border-t border-white/10 px-3 py-2">
          <ExpandedTabs />
        </div>

        {menuOpen && (
          <div className="md:hidden bg-[#162d4a] px-4 pb-4 space-y-3 border-t border-white/10">
            {user ? (
              <div className="pt-3 space-y-2">
                <div className="flex items-center justify-between py-1">
                  <span className="text-xs text-slate-300">{user.name}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${roleInfo.color}`}>
                    {roleInfo.label}
                  </span>
                </div>
                <button
                  onClick={() => { setMenuOpen(false); handleLogout(); }}
                  className="w-full text-left py-1.5 text-xs text-red-300 hover:text-red-200 flex items-center gap-2"
                >
                  <LogOut size={14} />
                  Logout
                </button>
              </div>
            ) : (
              <div className="pt-3">
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="block w-full text-center bg-teal-500 hover:bg-teal-600 text-white py-2 rounded-lg text-sm font-medium"
                >
                  Login
                </Link>
              </div>
            )}
          </div>
        )}
      </nav>
      <main className="flex-1">{children}</main>
      <footer className="bg-[#1e3a5f] text-slate-300 py-8 mt-auto">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <GraduationCap size={20} className="text-teal-400" />
            <span className="font-semibold text-white">KSV Skill Sets</span>
          </div>
          <p className="text-sm">Student Skills Development Portal</p>
          <p className="text-xs mt-2 text-slate-400">Â© {new Date().getFullYear()} KSV School. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
