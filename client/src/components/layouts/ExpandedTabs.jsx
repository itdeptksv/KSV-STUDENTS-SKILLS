import { useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Info, BookOpen, Award, User, Image, LayoutDashboard } from 'lucide-react';

const TABS = [
  { id: 'home', label: 'Home', to: '/home', icon: Home },
  { id: 'about', label: 'About', to: '/about', icon: Info },
  { id: 'academics', label: 'Kanchi Reads', to: '/academics', icon: BookOpen },
  { id: 'skills', label: 'Skills', to: '/skills', icon: Award },
  { id: 'profile', label: 'Profile', to: '/profile', icon: User },
  { id: 'gallery', label: 'Gallery', to: '/gallery', icon: Image },
  { id: 'dashboard', label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
];

function getActiveTabId(pathname) {
  const match = TABS.find((tab) => pathname === tab.to || pathname.startsWith(`${tab.to}/`));
  return match ? match.id : null;
}

export default function ExpandedTabs({ className = '', variant = 'default' }) {
  const location = useLocation();
  const [hoveredId, setHoveredId] = useState(null);
  const [focusedId, setFocusedId] = useState(null);
  const tabRefs = useRef([]);

  const activeId = useMemo(() => getActiveTabId(location.pathname), [location.pathname]);

  const onKeyDown = (e, index) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (index + 1) % TABS.length;
      tabRefs.current[next]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = (index - 1 + TABS.length) % TABS.length;
      tabRefs.current[next]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      tabRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      tabRefs.current[TABS.length - 1]?.focus();
    }
  };

  return (
    <div
      className={`w-full max-w-full overflow-x-auto scrollbar-hide ${className}`}
      role="tablist"
      aria-label="Main navigation"
    >
      <div className="inline-flex min-w-max items-center gap-1 rounded-2xl border border-white/15 bg-white/10 p-1 backdrop-blur-sm">
        {TABS.map((tab, index) => {
          const Icon = tab.icon;
          const isActive = activeId === tab.id;
          const isExpanded = isActive || hoveredId === tab.id || focusedId === tab.id;
          return (
            <Link
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              to={tab.to}
              role="tab"
              aria-selected={isActive}
              aria-current={isActive ? 'page' : undefined}
              tabIndex={0}
              onKeyDown={(e) => onKeyDown(e, index)}
              onMouseEnter={() => setHoveredId(tab.id)}
              onMouseLeave={() => setHoveredId(null)}
              onFocus={() => setFocusedId(tab.id)}
              onBlur={() => setFocusedId(null)}
              className={`group relative flex h-10 items-center justify-center rounded-xl px-3 outline-none transition-all duration-300 ease-out ${
                variant === 'library'
                  ? `focus-visible:ring-2 focus-visible:ring-[#c9a227]/80 ${
                      isActive
                        ? 'bg-[#f5f0e6] text-[#0f2342] font-semibold shadow-sm'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`
                  : variant === 'navy-white'
                  ? `focus-visible:ring-2 focus-visible:ring-white/80 ${
                      isActive
                        ? 'bg-white text-primary shadow-sm'
                        : 'text-white hover:bg-white/15 hover:text-white'
                    }`
                  : `focus-visible:ring-2 focus-visible:ring-primary/70 ${
                      isActive
                        ? 'bg-primary text-white shadow-sm'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`
              }`}
              title={tab.label}
            >
              <Icon size={18} aria-hidden="true" className="shrink-0" />
              <span
                className={`overflow-hidden whitespace-nowrap text-sm font-medium transition-all duration-300 ease-out ${
                  isExpanded ? 'ml-2 max-w-[120px] opacity-100' : 'ml-0 max-w-0 opacity-0'
                }`}
              >
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export { TABS as expandedTabs };
