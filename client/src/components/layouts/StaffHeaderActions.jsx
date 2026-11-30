import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

/**
 * Shared staff header actions (notifications · profile · logout).
 * Used by both the Dashboard layout and the Common View Page so the
 * staff identity section is identical everywhere.
 */
export default function StaffHeaderActions() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const [livePhoto, setLivePhoto] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      setPhotoError(false);
      setLivePhoto(e.detail?.photo ?? null);
    };
    window.addEventListener('staff-photo-updated', handler);
    return () => window.removeEventListener('staff-photo-updated', handler);
  }, []);

  const roleLabel = {
    admin: 'Admin',
    class_teacher: 'Class Teacher',
    skill_teacher: 'Skills Teacher',
  }[user?.role] || 'Staff';

  const rawId = user?.staffId || user?.employeeId || user?._id || '';
  const staffId = rawId ? (rawId.length > 12 ? rawId.slice(-8).toUpperCase() : rawId.toUpperCase()) : '';

  const initials = (user?.name || 'Staff')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const displayPhoto = livePhoto !== null ? livePhoto : (user?.photo || user?.profilePhoto || '');
  const photoSrc = displayPhoto && !photoError ? displayPhoto : null;

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out');
    navigate('/login');
  };

  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <button type="button" className="p-2 rounded-lg hover:bg-white/15 text-white" title="Notifications">
        <Bell size={18} />
      </button>

      {/* ── Staff Profile Header ── */}
      <div className="relative">
        <button
          onClick={() => setProfileOpen(!profileOpen)}
          className="staff-profile flex items-center gap-2.5 sm:gap-3 pl-1.5 pr-2 sm:pr-3 py-1.5 rounded-full text-left"
          aria-haspopup="menu"
          aria-expanded={profileOpen}
          title="Staff profile"
        >
          <span className="staff-avatar-ring shrink-0">
            {photoSrc ? (
              <img
                src={photoSrc}
                alt=""
                className="staff-avatar object-cover"
                onError={() => setPhotoError(true)}
              />
            ) : (
              <span className="staff-avatar staff-avatar--initials" aria-hidden="true">
                {initials}
              </span>
            )}
          </span>

          <span className="hidden sm:flex min-w-0 flex-col leading-tight">
            <span className="truncate text-sm font-semibold text-white max-w-[10rem]">
              {user?.name}
            </span>
            {staffId && (
              <span className="text-[11px] font-medium text-slate-300 tracking-wide">
                ID {staffId}
              </span>
            )}
            <span className="mt-0.5 inline-flex w-fit items-center rounded-full border border-[#c8a84b]/50 bg-[#c8a84b]/15 px-2 py-px text-[10px] font-semibold text-[#f0d870]">
              {roleLabel}
            </span>
          </span>

          <ChevronDown size={14} className="hidden sm:block text-slate-300 shrink-0" />
        </button>

        {profileOpen && (
          <div className="absolute right-0 mt-2 w-56 bg-[#1E3A5F] rounded-xl shadow-lg border border-[#294b75] py-1 z-50">
            <div className="px-4 py-2.5 border-b border-[#294b75]">
              <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
              <p className="text-xs text-slate-300 truncate">{user?.email}</p>
              {staffId && <p className="mt-1 text-[11px] text-[#f0d870] font-medium">ID {staffId}</p>}
            </div>
          </div>
        )}
      </div>

      <button
        onClick={handleLogout}
        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#0F172A] border border-[#294b75] text-white text-xs sm:text-sm font-semibold shadow-md hover:bg-[#1E3A5F] transition-colors"
        title="Logout"
      >
        <LogOut size={15} className="text-white shrink-0" />
        <span className="text-white">Logout</span>
      </button>
    </div>
  );
}