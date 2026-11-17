import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLocation, useNavigate } from 'react-router-dom';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { students as studentsApi } from '../../services';
import { classes as classesApi } from '../../services';
import { X, Search, GraduationCap } from 'lucide-react';
import EmptyState from '../../components/common/EmptyState';
import StudentAvatar from '../../components/students/StudentAvatar';

export default function ClassStudentsPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const classId = location.pathname.split('/')[3];

  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState(classId);

  useEffect(() => {
    // Load class name and students
    Promise.all([
      classesApi.list().then((r) => setClasses(r.data.data || [])),
      studentsApi.list({ class: classId, limit: 200 }).then((r) => setStudents(r.data.data || [])),
    ]).catch(() => setStudents([]));
  }, [classId]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center p-6">Loading...</div>;
  }

  const className = classes.find((c) => c._id === classId)?.name || 'Unknown Class';

  const goBack = () => {
    setSelectedClass(classId);
    navigate('/profile/class/' + classId);
  };

  const filteredStudents = students.filter((s) =>
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        <nav className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm mb-8">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-[#1e3a5f]">
              {className} - Students
            </h2>
            <Button
              variant="secondary"
              onClick={goBack}
              className="flex items-center gap-2"
            >
              <X size={16} /> Back to Classes
            </Button>
          </div>

          {/* Search and Filter */}
          <div className="mt-4 flex flex-col sm:flex-row gap-3">
            <Input
              placeholder="Search students..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1"
            />
            <Search size={16} className="text-slate-400" />
          </div>

          {/* Students List */}
          {filteredStudents.length > 0 ? (
            <div className="mt-6 space-y-4">
              {filteredStudents.map((student) => (
                <div
                  key={student._id}
                  className="p-5 rounded-xl border border-slate-200 bg-white hover:border-teal-300 transition-all cursor-pointer"
                  onClick={() => navigate(`/profile/student/${student._id}`)}
                  role="button"
                  tabIndex={0}
                >
                  <div className="flex items-center gap-4">
                    <StudentAvatar student={student} size="md" showName={false} />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-bold text-slate-900">
                        {student.name}
                      </h3>
                      <p className="text-sm text-slate-500">
                        {student.class?.name || 'N/A'} · {student.admissionNumber || ''}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<GraduationCap size={48} className="text-teal-300" />}
              title="No Students Yet"
              description={
                selectedClass
                  ? 'No students found in this class. Add students to start tracking their skills.'
                  : 'No classes found. Create classes first.'
              }
            />
          )}

          {/* No search results */}
          {filteredStudents.length === 0 && search.trim().length > 0 && (
            <div className="mt-6 text-center py-12">
              <p className="text-slate-500">No students found matching "{search}".</p>
            </div>
          )}
        </nav>
      </div>
    </div>
  );
}