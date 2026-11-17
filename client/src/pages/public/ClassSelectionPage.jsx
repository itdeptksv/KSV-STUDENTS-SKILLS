import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../../components/common/Button';
import Select from '../../components/common/Select';
import { classes as classesApi } from '../../services';
import { GraduationCap, X } from 'lucide-react';

export default function ClassSelectionPage() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  const [classes, setClasses] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState(null);

  useEffect(() => {
    classesApi.list().then((r) => setClasses(r.data.data || [])).catch(() => setClasses([]));
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center p-6">Loading...</div>;
  }

  const classOptions = [
    { value: 'pre kg', label: 'Pre-KG' },
    { value: 'kg', label: 'KG' },
    ...classes.map((c) => ({
      value: c._id || c.name.toLowerCase().replace(/\s+/g, '-'),
      label: c.name,
    })),
  ].filter((opt, idx, arr) => arr.findIndex(o => o.value === opt.value) === idx);

  const handleClassSelect = (classId) => {
    setSelectedClass(classId);
    navigate(`/profile/class/${classId}`);
  };

  const goBack = () => {
    setSelectedClass(null);
    navigate('/profile');
  };

  if (menuOpen) {
    return (
      <div className="md:hidden bg-[#162d4a] px-4 pb-4 space-y-2">
        {classOptions.map((opt) => (
          <Link
            key={opt.value}
            to={`/profile/class/${opt.value}`}
            onClick={() => setMenuOpen(false)}
            className="block py-2 text-slate-200 hover:text-teal-300 font-medium"
          >
            {opt.label}
          </Link>
        ))}
        {user ? (
          <div className="pt-2 border-t border-white/10 space-y-2">
            <Link
              to="/profile"
              onClick={() => setMenuOpen(false)}
              className="w-full bg-teal-500 hover:bg-teal-400 text-slate-900 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2"
            >
              <GraduationCap size={15} /> Class Selection
            </Link>
            <button
              onClick={() => { setMenuOpen(false); const r = confirm('Logout?'); if (r) handleLogout(); }}
              className="w-full text-left py-1.5 text-xs text-red-300 hover:text-red-200 flex items-center gap-2"
            >
              <X size={14} /> Logout
            </button>
          </div>
        ) : (
          <Link to="/profile" onClick={() => setMenuOpen(false)} className="block py-2 text-sm text-teal-300 font-medium">Profile</Link>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        <nav className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm mb-8">
          <h2 className="text-2xl font-bold text-[#1e3a5f] mb-6">
            {selectedClass ? `Class: ${getClassName(selectedClass)}` : 'Select a Class'}
          </h2>
          
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {classOptions.map((opt) => (
              <div
                key={opt.value}
                className={`p-4 rounded-xl border ${selectedClass === opt.value ? 'border-teal-500 bg-teal-50' : 'border-slate-200 hover:border-teal-300 transition-colors cursor-pointer'}`}
                onClick={() => handleClassSelect(opt.value)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && handleClassSelect(opt.value)}
              >
                <GraduationCap size={20} className="text-teal-500 mb-2 block" />
                <span className="font-medium text-slate-800">{opt.label}</span>
                {opt.value !== 'pre kg' && opt.value !== 'kg' && (
                  <span className="text-xs text-teal-400 ml-auto">({getStudentCount(opt.value)} students)</span>
                )}
              </div>
            ))}
          </div>

          {selectedClass && (
            <div className="mt-6 p-4 bg-teal-50 rounded-xl border border-teal-200">
              <h3 className="text-semibold text-teal-800 mb-3">Class Students</h3>
              <p className="text-slate-600">
                {getStudentCount(selectedClass)} students in this class
              </p>
              <Link
                to={`/profile/class/${selectedClass}/students`}
                className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 bg-teal-100 text-teal-800 text-xs font-medium rounded-lg hover:bg-teal-200 transition-colors"
              >
                View All Students
                <svg size={12} className="transition-transform rotate-180" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M6 9l6 6 6-6"/>
                </svg>
              </Link>
              <Button
                variant="secondary"
                onClick={goBack}
                className="mt-3 w-full"
              >
                <X size={16} /> Back to Class Selection
              </Button>
            </div>
          )}
        </nav>
      </div>
    </div>
  );
}

function getClassName(classId) {
  const classMap = {
    'pre kg': 'Pre-KG',
    'kg': 'KG',
  };
  return classMap[classId] || classId;
}

function getStudentCount(classId) {
  // Count students in class - would need API call
  return 0;
}