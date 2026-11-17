import { useEffect, useState, useCallback } from 'react';
import { classes as classesApi, students as studentsApi, submissions as submissionsApi } from '../../services';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Select from '../../components/common/Select';
import EmptyState from '../../components/common/EmptyState';
import { PageLoader } from '../../components/common/Spinner';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import StudentAvatar from '../../components/students/StudentAvatar';
import {
  Upload,
  CheckCircle,
  Save,
  Edit,
  Trash2,
  Image,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDate } from '../../utils/helpers';

const photoUrl = (submission) => {
  if (!submission) return null;
  if (submission.photo?.dataUrl) return submission.photo.dataUrl;
  if (submission.photoPath) return `/${submission.photoPath}`;
  return null;
};

export default function AcademicsDashboardPage() {
  const { user } = useAuth();
  const [classesList, setClassesList] = useState([]);
  const [students, setStudents] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [listLoading, setListLoading] = useState(false);

  // Submission form state
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedStudent, setSelectedStudent] = useState('');
  const [photo, setPhoto] = useState(null);
  const [editingPhotoUrl, setEditingPhotoUrl] = useState(null);
  const [saving, setSaving] = useState(false);

  // Edit / Delete state
  const [editingId, setEditingId] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await classesApi.list();
      let classes = res.data.data || [];
      // Class teachers can only submit for their assigned classes
      if (user?.role === 'class_teacher') {
        const assigned = user.assignedClasses || [];
        classes = classes.filter((c) => assigned.includes(c._id));
      }
      classes.sort((a, b) => (a.order || 0) - (b.order || 0));
      setClassesList(classes);
    } catch {
      toast.error('Failed to load classes');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const loadClassData = async (classId) => {
    setSelectedClass(classId);
    setSelectedStudent('');
    setStudents([]);
    setSubmissions([]);
    setListLoading(true);
    try {
      const [sRes, subRes] = await Promise.all([
        studentsApi.list({ class: classId, limit: 100 }),
        submissionsApi.list({ class: classId, limit: 100 }),
      ]);
      setStudents(sRes.data.data || []);
      setSubmissions(subRes.data.data || []);
    } catch {
      toast.error('Failed to load class data');
    } finally {
      setListLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedClass || !selectedStudent) {
      toast.error('Please select a class and student.');
      return;
    }
    if (!editingId && !photo) {
      toast.error('Please select a work photo.');
      return;
    }
    const studentObj = students.find((s) => s._id === selectedStudent);
    if (!studentObj) {
      toast.error('Invalid student selected.');
      return;
    }

    const formData = new FormData();
    formData.append('student', selectedStudent);
    formData.append('class', selectedClass);
    formData.append('section', studentObj.section || 'A');
    if (photo) formData.append('photo', photo);

    setSaving(true);
    try {
      if (editingId) {
        await submissionsApi.update(editingId, formData);
        toast.success('Submission updated successfully');
      } else {
        await submissionsApi.create(formData);
        toast.success('Submission saved successfully');
      }
      setSelectedStudent('');
      setPhoto(null);
      setEditingPhotoUrl(null);
      setEditingId(null);
      await loadClassData(selectedClass);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save submission');
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setSelectedStudent('');
    setPhoto(null);
    setEditingPhotoUrl(null);
  };

  const handleEdit = async (sub) => {
    const clsId = sub.class?._id || sub.class || '';
    const stuId = sub.student?._id || sub.student || '';
    if (clsId && clsId !== selectedClass) {
      await loadClassData(clsId);
    }
    setEditingId(sub._id);
    setSelectedClass(clsId);
    setSelectedStudent(stuId);
    setPhoto(null);
    setEditingPhotoUrl(photoUrl(sub));
  };

  const handleDelete = (id) => {
    setDeleteConfirmId(id);
  };

  const confirmDelete = async () => {
    const id = deleteConfirmId;
    setDeleting(id);
    try {
      await submissionsApi.remove(id);
      toast.success('Submission deleted successfully');
      setDeleteConfirmId(null);
      setDeleting(null);
      await loadClassData(selectedClass);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete submission');
      setDeleteConfirmId(null);
      setDeleting(null);
    }
  };

  if (loading) return <PageLoader />;

  const classOptions = classesList.map((c) => ({ value: c._id, label: c.name }));
  const studentOptions = students.map((s) => ({
    value: s._id,
    label: `${s.name} ${s.admissionNumber ? `(${s.admissionNumber})` : ''}`,
  }));

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Academics — Student Work Submissions</h1>
          <p className="text-slate-500 text-sm">
            Upload student work photos for the selected class and student. Uploaded work appears on the Common Page under Academics.
          </p>
        </div>
        <Badge variant="blue">{user?.role.replace('_', ' ')}</Badge>
      </div>

      {/* Submission form */}
      <Card>
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
          <Upload size={20} className="text-teal-600" />
          <h2 className="font-semibold text-slate-800">Submit Student Work</h2>
        </div>
        <div className="p-5">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-700">Class <span className="text-red-500 ml-0.5">*</span></label>
                <Select
                  placeholder="Select a class"
                  options={classOptions}
                  value={selectedClass}
                  onChange={(e) => loadClassData(e.target.value)}
                  disabled={loading}
                  className="w-full"
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-700">Student Name <span className="text-red-500 ml-0.5">*</span></label>
                <Select
                  placeholder={!selectedClass ? 'Select a class first' : 'Select a student'}
                  options={studentOptions}
                  value={selectedStudent}
                  onChange={(e) => setSelectedStudent(e.target.value)}
                  disabled={!selectedClass}
                  className="w-full"
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-700">Work Photo {editingId ? null : <span className="text-red-500 ml-0.5">*</span>}</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100 disabled:file:bg-slate-100 disabled:file:text-slate-400"
                />
                {photo && (
                  <p className="text-xs text-slate-500 flex items-center gap-2">
                    <CheckCircle size={12} className="text-green-600" /> {photo.name}
                  </p>
                )}
                {editingId && editingPhotoUrl && (
                  <>
                    <p className="text-xs text-slate-500 flex items-center gap-2 mt-1">
                      <Image size={12} className="text-teal-600" /> Existing work photo (kept unless replaced)
                    </p>
                    <img
                      src={editingPhotoUrl}
                      alt="Current work photo"
                      className="mt-1 w-32 h-32 object-cover rounded border border-slate-200"
                    />
                  </>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <Button
                variant="secondary"
                type="button"
                onClick={cancelEdit}
                disabled={saving}
              >
                {editingId ? 'Cancel Edit' : 'Cancel'}
              </Button>
              <Button
                type="submit"
                loading={saving}
                disabled={!selectedClass || !selectedStudent || (!editingId && !photo) || saving}
                className="bg-teal-600 hover:bg-teal-700"
              >
                <Save size={16} /> {editingId ? 'Update Submission' : 'Save Submission'}
              </Button>
            </div>
          </form>
        </div>
      </Card>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={!!deleteConfirmId}
        onClose={() => setDeleteConfirmId(null)}
        title="Delete Submission"
        message="Are you sure you want to delete this submission?"
        loading={deleting}
        variant="danger"
        onConfirm={confirmDelete}
      />

      {/* Recent submissions for the selected class */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-slate-800">Recent Submissions</h2>
          {selectedClass && (
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              For {classesList.find((c) => c._id === selectedClass)?.name}
            </span>
          )}
        </div>
        {listLoading ? (
          <div className="flex items-center justify-center min-h-64"><PageLoader /></div>
        ) : submissions.length === 0 ? (
          <EmptyState title="No submissions yet" description="Uploaded student work will appear here." />
        ) : (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {submissions.map((sub) => {
              const student = sub.student || {};
              const cls = sub.class || {};
              const isAuthorized = user?.role === 'admin' ||
                (user?.role === 'class_teacher' && user.assignedClasses?.includes(sub.class)) ||
                user?.role === 'skill_teacher';
              return (
                <div key={sub._id} className="px-4 py-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <StudentAvatar student={student} size="sm" showName={false} />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-slate-800 truncate">{student.name}</p>
                        <p className="text-xs text-slate-500">
                          {cls.name ? `Class: ${cls.name}` : ''}
                          {student.admissionNumber ? `  •  ${student.admissionNumber}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-sm font-medium text-slate-800">{formatDate(sub.createdAt)}</p>
                        <p className="text-xs text-slate-400">{sub.submittedBy?.name || 'Teacher'}</p>
                      </div>
                      {sub.photo && (
                        <div className="w-16 h-16 rounded-lg border border-slate-200 overflow-hidden">
                          <img src={photoUrl(sub)} alt="Work" className="w-full h-full object-cover" />
                        </div>
                      )}
                      {isAuthorized && (
                        <div className="flex gap-1 text-xs">
                          {editingId && editingId === sub._id ? null : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(sub)}
                            >
                              <Edit size={12} /> Edit
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(sub._id)}
                          >
                            <Trash2 size={12} /> Delete
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
