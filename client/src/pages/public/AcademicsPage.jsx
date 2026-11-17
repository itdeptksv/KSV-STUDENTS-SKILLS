import { useEffect, useState, useCallback } from 'react';
import { classes as classesApi, submissions as submissionsApi } from '../../services';
import { PageLoader } from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Select from '../../components/common/Select';
import Modal from '../../components/common/Modal';
import StudentAvatar from '../../components/students/StudentAvatar';
import {
  BookOpen,
  Upload,
  FileText,
  ChevronRight,
  Image,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDate } from '../../utils/helpers';

// Photo url works in both local mode (IndexedDB dataUrl) and API mode (/uploads/<path>)
const photoUrl = (submission) => {
  if (!submission) return null;
  if (submission.photo?.dataUrl) return submission.photo.dataUrl;
  if (submission.photoPath) return `/${submission.photoPath}`;
  return null;
};

const GUIDELINES = [
  'Student work may be uploaded only by Class Teachers, Skill Teachers, and Admins via the Dashboard Academics module.',
  'Each submission must include the student name, class, and one work photo (JPEG, PNG, or WebP, up to 5 MB).',
  'Submissions are grouped by class and student name so parents and visitors can view a student\'s uploaded work.',
  'The Common Page is view-only: visitors cannot upload, edit, or delete submissions.',
];

export default function AcademicsPage() {
  const [loading, setLoading] = useState(true);
  const [classesList, setClassesList] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [submissions, setSubmissions] = useState([]);
  const [subLoading, setSubLoading] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [viewModal, setViewModal] = useState(false);

  const loadClasses = useCallback(async () => {
    try {
      const res = await classesApi.list();
      setClassesList(res.data.data || []);
    } catch {
      // Classes are optional context; the page still works without them
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const loadSubmissions = async (classId) => {
    setSubLoading(true);
    try {
      const res = await submissionsApi.list({ class: classId, limit: 100 });
      const list = res.data.data || [];
      const byStudent = new Map();
      list.forEach((sub) => {
        const student = sub.student || {};
        const key = student._id || student.name || 'unknown';
        if (!byStudent.has(key)) {
          byStudent.set(key, { student, submissions: [] });
        }
        byStudent.get(key).submissions.push(sub);
      });
      setSubmissions(Array.from(byStudent.values()));
    } catch {
      toast.error('Failed to load submissions');
    } finally {
      setSubLoading(false);
    }
  };

  const handleClassChange = (classId) => {
    setSelectedClass(classId);
    setSelectedStudent(null);
    if (classId) loadSubmissions(classId);
  };

  const openStudent = (student) => {
    setSelectedStudent(student);
    setViewModal(true);
  };

  const submissionPhoto = (sub) => {
    const url = photoUrl(sub);
    return url ? (
      <img src={url} alt="Student work" className="w-full h-48 object-cover rounded-xl border border-slate-200 bg-slate-50" />
    ) : (
      <div className="w-full h-48 bg-slate-100 rounded-xl border border-slate-200 flex flex-col items-center justify-center">
        <Image size={32} className="text-slate-400 mb-2" />
        <p className="text-xs text-slate-400">No photo uploaded</p>
      </div>
    );
  };

  if (loading) return <PageLoader />;

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="mb-10">
          <h1 className="text-3xl font-bold text-[#1e3a5f] mb-2">Academics</h1>
          <p className="text-slate-500">
            Student work submissions â€” view class-wise submissions and submission guidelines.
          </p>
        </div>

        {/* Submission Guidelines */}
        <Card className="mb-10">
          <div className="flex items-start gap-3 px-5 py-4 border-b border-slate-100">
            <BookOpen size={20} className="text-blue-600 mt-0.5" />
            <h2 className="font-semibold text-slate-800">Submission Guidelines</h2>
          </div>
          <div className="p-5 space-y-3">
            <p className="text-sm text-slate-600">
              Rules for submitting student work to the KSV Skill Sets portal:
            </p>
            <ol className="list-decimal list-inside space-y-2 text-sm text-slate-600">
              {GUIDELINES.map((rule, i) => (
                <li key={i}>{rule}</li>
              ))}
            </ol>
            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck size={12} />
              <span>Common Page access: View only â€” no uploads or edits by visitors.</span>
            </div>
          </div>
        </Card>

        {/* Submission Area */}
        <Card>
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Upload size={20} className="text-teal-600" />
              <h2 className="font-semibold text-slate-800">Submission Area</h2>
            </div>
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">View Only</span>
          </div>
          <div className="p-5">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-700">Select Class <span className="text-red-500 ml-0.5">*</span></label>
                <Select
                  placeholder="Choose a class"
                  options={classesList.map((c) => ({ value: c._id, label: c.name }))}
                  value={selectedClass}
                  onChange={(e) => handleClassChange(e.target.value)}
                  className="w-full"
                />
              </div>
              <div className="flex items-end col-span-1 md:col-span-3">
                {subLoading ? <PageLoader size="sm" className="mr-2" /> : null}
                {selectedClass && (
                  <Button variant="secondary" size="sm" onClick={() => handleClassChange('')}>
                    <FileText size={14} /> Reset
                  </Button>
                )}
              </div>
            </div>
            {!selectedClass && classesList.length > 0 && (
              <div className="mt-6 p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                <p className="text-sm text-slate-500">Select a class to see students who have uploaded work.</p>
              </div>
            )}

            {selectedClass && (
              <div className="mt-6">
                {submissions.length === 0 ? (
                  <EmptyState
                    title="No submissions yet"
                    description={`No student work has been uploaded for ${classesList.find((c) => c._id === selectedClass)?.name || 'this class'}.`}
                  />
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
{submissions.map(({ student, submissions: subs }) => {
                      const latest = subs[0];
                      return (
                        <div key={student._id || student.name} className="px-4 py-4 hover:bg-slate-50 cursor-pointer transition-colors" onClick={() => openStudent(student)}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <StudentAvatar student={student} size="sm" showName={false} />
                              <div>
                                <p className="font-medium text-slate-800">{student.name}</p>
                                <p className="text-xs text-slate-500">
                                  {student.admissionNumber ? `Admission No: ${student.admissionNumber}  •  ` : ''}
                                  Latest: {formatDate(latest.createdAt)}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="blue">{subs.length}</Badge>
                              <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); openStudent(student); }}>
                                View <ChevronRight size={14} />
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>

        {/* Student submission detail modal */}
        <Modal open={viewModal} onClose={() => setViewModal(false)} title="Submission Details" size="md">
          {selectedStudent && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-slate-400 font-medium uppercase text-xs tracking-wider mb-1">Student</p>
                  <p className="font-medium text-slate-800">{selectedStudent.student?.name || selectedStudent.name}</p>
                </div>
                <div>
                  <p className="text-slate-400 font-medium uppercase text-xs tracking-wider mb-1">Class</p>
                  <p className="font-medium text-slate-800">
                    {(selectedStudent.class?.name || 'â€”')}
                    {selectedStudent.student?.admissionNumber ? `  â€¢  ${selectedStudent.student.admissionNumber}` : ''}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-slate-400 font-medium uppercase text-xs tracking-wider mb-1">Uploaded Work</p>
                {submissions
                  .find(({ student }) => (student._id || student.name) === (selectedStudent._id || selectedStudent.name))
                  ?.submissions.map((sub, i) => (
                    <div key={i} className="border border-slate-200 rounded-xl p-4">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-medium text-slate-600">Submission {i + 1}</p>
                        <p className="text-xs text-slate-400">{formatDate(sub.createdAt)}</p>
                      </div>
                      {submissionPhoto(sub)}
                      {sub.photo?.originalName || sub.photoOriginalName ? (
                        <p className="mt-2 text-xs text-slate-500">{sub.photo?.originalName || sub.photoOriginalName}</p>
                      ) : null}
                      <p className="mt-2 text-xs text-slate-500">
                        Uploaded by {sub.submittedBy?.name || 'Teacher'} ({sub.submittedBy?.role || 'â€”'})
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </Modal>
      </div>
  );
}
