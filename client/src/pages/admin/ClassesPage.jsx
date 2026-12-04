import { useEffect, useState, useCallback } from 'react';
import { classes as classesApi } from '../../services';
import { useForm } from 'react-hook-form';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';
import { PageLoader } from '../../components/common/Spinner';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { Plus, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';

const GROUP_OPTIONS = [
  { value: 'Pre-KG–2', label: 'Pre-KG – Class 2' },
  { value: 'Classes 3–5', label: 'Classes 3–5' },
  { value: 'Classes 6–8', label: 'Classes 6–8' },
  { value: 'Classes 9–12', label: 'Classes 9–12' },
];

const STATUS_OPTIONS = [
  { value: 'Active', label: 'Active' },
  { value: 'Inactive', label: 'Inactive' },
];

export default function ClassesPage() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [classModal, setClassModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [sectionModal, setSectionModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const classForm = useForm();
  const sectionForm = useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await classesApi.list({ includeInactive: true });
      setClasses(res.data.data || []);
    } catch { toast.error('Failed to load classes'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onCreateClass = async (values) => {
    setSaving(true);
    try {
      await classesApi.create({ ...values, order: classes.length + 1 });
      toast.success('Class created');
      setClassModal(false);
      classForm.reset();
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const onAddSection = async (values) => {
    if (!selected) return;
    setSaving(true);
    try {
      await classesApi.addSection(selected._id, values);
      toast.success('Section added');
      setSectionModal(false);
      sectionForm.reset();
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const openEdit = (cls) => {
    setEditing(cls);
    classForm.reset({
      name: cls.name,
      shortName: cls.shortName,
      classGroup: cls.classGroup,
      isActive: cls.isActive ? 'Active' : 'Inactive',
    });
    setClassModal(true);
  };

  const onUpdateClass = async (values) => {
    if (!editing) return;
    setSaving(true);
    try {
      await classesApi.update(editing._id, {
        name: values.name,
        shortName: values.shortName,
        classGroup: values.classGroup,
        isActive: values.isActive === 'Active',
      });
      toast.success('Class updated');
      setClassModal(false);
      setEditing(null);
      classForm.reset();
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const openDelete = (cls) => {
    setDeleteTarget(cls);
  };

  const onDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await classesApi.remove(deleteTarget._id);
      toast.success('Class deleted');
      setDeleteTarget(null);
      if (selected?._id === deleteTarget._id) setSelected(null);
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setDeleteLoading(false); }
  };

  const selectedClass = classes.find((c) => c._id === selected?._id);

  if (loading) return <PageLoader />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Classes & Sections</h1>
        <Button onClick={() => setClassModal(true)}><Plus size={16} />Add Class</Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-800">Classes</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {classes.map((cls) => (
              <div key={cls._id} onClick={() => setSelected(cls)}
                className={`w-full flex items-center justify-between px-5 py-3 hover:bg-slate-50 text-left cursor-pointer ${selected?._id === cls._id ? 'bg-blue-50' : ''}`}>
                <div>
                  <p className="font-medium text-slate-800">{cls.name}</p>
                  <p className="text-xs text-slate-400">{cls.classGroup} · {cls.sections?.length || 0} sections</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={cls.isActive ? 'green' : 'gray'}>{cls.isActive ? 'Active' : 'Inactive'}</Badge>
                  <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); openEdit(cls); }}>Edit</Button>
                  <Button size="sm" variant="danger" onClick={(e) => { e.stopPropagation(); openDelete(cls); }}>Delete</Button>
                  <ChevronRight size={16} className="text-slate-400" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {selectedClass && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-800">Sections — {selectedClass.name}</h2>
              <Button size="sm" onClick={() => setSectionModal(true)}><Plus size={14} />Add Section</Button>
            </div>
            <div className="divide-y divide-slate-100">
              {selectedClass.sections?.length === 0 ? (
                <p className="px-5 py-8 text-sm text-slate-400 text-center">No sections yet.</p>
              ) : selectedClass.sections?.map((s) => (
                <div key={s._id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="font-medium text-slate-800">Section {s.name}</p>
                    {s.classTeacher && <p className="text-xs text-slate-400">Teacher: {s.classTeacher.name}</p>}
                  </div>
                  <Badge variant={s.isActive ? 'green' : 'gray'}>{s.isActive ? 'Active' : 'Inactive'}</Badge>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <Modal open={classModal} onClose={() => { setClassModal(false); setEditing(null); classForm.reset(); }} title={editing ? 'Edit Class' : 'Add Class'} size="sm">
        <form onSubmit={classForm.handleSubmit(editing ? onUpdateClass : onCreateClass)} className="space-y-4">
          <Input label="Class Name (e.g. Class 6)" required {...classForm.register('name', { required: true })} />
          <Input label="Short Name (e.g. C6)" required {...classForm.register('shortName', { required: true })} />
          <Select label="Class Group" required options={GROUP_OPTIONS} placeholder="Select group" {...classForm.register('classGroup', { required: true })} />
          {editing && (
            <Select label="Status" required options={STATUS_OPTIONS} {...classForm.register('isActive', { required: true })} />
          )}
          <div className="flex justify-end gap-3">
            <Button variant="secondary" type="button" onClick={() => { setClassModal(false); setEditing(null); classForm.reset(); }}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? 'Update' : 'Create'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={sectionModal} onClose={() => setSectionModal(false)} title={`Add Section to ${selectedClass?.name}`} size="sm">
        <form onSubmit={sectionForm.handleSubmit(onAddSection)} className="space-y-4">
          <Input label="Section Name (e.g. A)" required {...sectionForm.register('name', { required: true })} />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" type="button" onClick={() => setSectionModal(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Add</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={onDelete}
        title="Delete Class"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
        loading={deleteLoading}
      />
    </div>
  );
}
