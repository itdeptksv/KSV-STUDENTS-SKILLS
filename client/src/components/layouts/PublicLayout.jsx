import { Link, useLocation } from 'react-router-dom';
import { Menu, X, LayoutDashboard } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { PageLoader } from '../common/Spinner';
import ExpandedTabs from './ExpandedTabs';
import SchoolBrand from '../common/SchoolBrand';
import StaffHeaderActions from './StaffHeaderActions';

export default function PublicLayout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, loading } = useAuth();
  const location = useLocation();
  const isLibraryPage = location.pathname === '/academics' || location.pathname.startsWith('/academics/');

  if (loading) {
    return <PageLoader />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <nav className={isLibraryPage ? 'bg-[#0f2342] text-white sticky top-0 z-40 shadow-lg border-b-[3px] border-[#c9a227]' : 'bg-gradient-to-r from-slate-900 via-slate-800 to-primary text-white sticky top-0 z-40 shadow-lg'}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 h-16 md:h-20">
            <Link to="/home" className="flex items-center gap-2 flex-shrink-0">
              <div className="rounded-lg bg-white shadow-sm" style={{ padding: '4px 6px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <SchoolBrand size="navbar" className="min-w-0 flex-shrink-0" />
              </div>
            </Link>

            <div className="hidden md:flex flex-1 min-w-0 justify-center">
              <ExpandedTabs variant={isLibraryPage ? 'library' : 'navy-white'} />
            </div>

            <div className="flex items-center gap-3 md:gap-4 flex-shrink-0 ml-auto">
              {user ? (
                <div className="hidden lg:flex items-center gap-3 pl-3 md:pl-4 border-l border-white/20">
                  <StaffHeaderActions />
                </div>
              ) : (
                <Link
                  to="/login"
                  className="hidden sm:inline-block bg-white text-primary hover:bg-slate-100 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors"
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
          <ExpandedTabs variant={isLibraryPage ? 'library' : 'navy-white'} />
        </div>

        {menuOpen && (
          <div className="md:hidden bg-slate-900 px-4 pb-4 space-y-3 border-t border-white/10">
            {user ? (
              <div className="pt-3 space-y-2">
                <StaffHeaderActions />
              </div>
            ) : (
              <div className="pt-3">
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="block w-full text-center bg-white text-primary hover:bg-slate-100 py-2 rounded-lg text-sm font-medium"
                >
                  Login
                </Link>
              </div>
            )}
          </div>
        )}
      </nav>
      <main className={isLibraryPage ? 'flex-1 bg-[#120904]' : 'flex-1 bg-gradient-to-br from-primary via-[var(--color-glacier)] to-[#0d9488]'}>{children}</main>
      {!isLibraryPage && <footer
        className="ksv-footer bg-gradient-to-r from-slate-900 via-slate-800 to-primary text-white py-8 mt-auto [&_a]:text-white [&_svg]:text-white"
        style={{ color: '#ffffff' }}
      >
        <div className="max-w-7xl mx-auto px-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <SchoolBrand size="footer" align="left" />
          </div>
          <p className="text-sm text-white">Student Skills Development Portal</p>
          <p className="text-xs mt-2 text-white">Â© {new Date().getFullYear()} Kanchi Skill Education. All rights reserved.</p>
        </div>
      </footer>}
    </div>
  );
}
