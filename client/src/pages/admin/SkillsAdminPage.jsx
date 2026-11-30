import { useEffect, useState, useCallback } from 'react';
import { skills as skillsApi } from '../../services';
import { useForm } from 'react-hook-form';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Badge from '../../components/common/Badge';
import { PageLoader } from '../../components/common/Spinner';
import { Plus, ChevronRight, Edit, Trash2, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function SkillsAdminPage() {
  const [areas, setAreas] = useState([]);
  const [subSkills, setSubSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [areaModal, setAreaModal] = useState(false);
  const [subModal, setSubModal] = useState(false);
  const [editingArea, setEditingArea] = useState(null);
  const [editingSubSkill, setEditingSubSkill] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState({ type: null, item: null });

  const areaForm = useForm();
  const subForm = useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, s] = await Promise.all([skillsApi.listAreas({ active: 'false' }), skillsApi.listSubSkills({ active: 'false' })]);
      setAreas(a.data.data || []);
      setSubSkills(s.data.data || []);
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!areas.length) {
      setSelected(null);
      return;
    }
    setSelected((current) => areas.find((area) => area._id === current?._id) || areas[0]);
  }, [areas]);

  const openCreateArea = () => { setEditingArea(null); areaForm.reset({ name: '', description: '', color: '#74A9D8', isActive: true }); setAreaModal(true); };
  const openEditArea = (a) => { setEditingArea(a); areaForm.reset({ name: a.name, description: a.description || '', color: a.color || '#74A9D8', isActive: a.isActive }); setAreaModal(true); };

  const onSaveArea = async (values) => {
    setSaving(true);
    try {
      if (editingArea) await skillsApi.updateArea(editingArea._id, values);
      else await skillsApi.createArea(values);
      toast.success(editingArea ? 'Updated' : 'Created');
      setAreaModal(false);
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const openCreateSubSkill = () => {
    const area = selected || areas[0];
    if (!area) return;
    setSelected(area);
    setEditingSubSkill(null);
    subForm.reset({ name: '', description: '', isActive: true });
    setSubModal(true);
  };
  const openEditSubSkill = (s) => { setEditingSubSkill(s); subForm.reset({ name: s.name, description: s.description || '', isActive: s.isActive }); setSubModal(true); };

  const onSaveSubSkill = async (values) => {
    if (!selected) return;
    setSaving(true);
    try {
      if (editingSubSkill) {
        await skillsApi.updateSubSkill(editingSubSkill._id, values);
        toast.success('Sub-skill updated');
      } else {
        await skillsApi.createSubSkill({ ...values, skillArea: selected._id });
        toast.success('Sub-skill created');
      }
      setSubModal(false);
      subForm.reset();
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const confirmDelete = (type, item) => {
    setDeleteConfirm({ type, item });
  };

  const executeDelete = async () => {
    const { type, item } = deleteConfirm;
    setSaving(true);
    try {
      if (type === 'area') {
        await skillsApi.removeArea(item._id);
        toast.success('Skill area deleted');
      } else if (type === 'subskill') {
        await skillsApi.removeSubSkill(item._id);
        toast.success('Sub-skill deleted');
      }
      setDeleteConfirm({ type: null, item: null });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete');
    } finally {
      setSaving(false);
    }
  };

  const areaSubSkills = subSkills.filter((s) => s.skillArea?._id === selected?._id || s.skillArea === selected?._id);

  if (loading) return <PageLoader />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Skill Areas & Sub-Skills</h1>
        <Button onClick={openCreateArea}><Plus size={16} />Add Skill Area</Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="px-5 py-4 border-b border-slate-100"><h2 className="font-semibold text-slate-800">Skill Areas</h2></div>
          <div className="divide-y divide-slate-100">
            {areas.map((area) => (
              <div key={area._id} onClick={() => setSelected(area)}
                className={`flex items-center justify-between px-5 py-3 cursor-pointer hover:bg-slate-50 ${selected?._id === area._id ? 'bg-blue-50' : ''}`}>
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: area.color || '#74A9D8' }} />
                  <div>
                    <p className="font-medium text-slate-800">{area.name}</p>
                    <p className="text-xs text-slate-400">{subSkills.filter((s) => s.skillArea?._id === area._id || s.skillArea === area._id).length} sub-skills</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={area.isActive ? 'green' : 'gray'}>{area.isActive ? 'Active' : 'Disabled'}</Badge>
                  <button onClick={(e) => { e.stopPropagation(); openEditArea(area); }} className="p-1 hover:bg-slate-100 rounded text-slate-400" title="Edit"><Edit size={14} /></button>
                  <button onClick={(e) => { e.stopPropagation(); confirmDelete('area', area); }} className="p-1 hover:bg-red-50 rounded text-red-500" title="Delete"><Trash2 size={14} /></button>
                  <ChevronRight size={16} className="text-slate-400" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {selected && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-800">Sub-Skills — {selected.name}</h2>
              <Button type="button" size="sm" onClick={openCreateSubSkill}><Plus size={14} />Add</Button>
            </div>
            <div className="divide-y divide-slate-100">
              {areaSubSkills.length === 0 ? (
                <p className="px-5 py-8 text-sm text-slate-400 text-center">No sub-skills yet.</p>
              ) : areaSubSkills.map((s) => (
                <div key={s._id} className="flex items-center justify-between px-5 py-3">
                  <p className="text-sm text-slate-700">{s.name}</p>
                  <div className="flex items-center gap-2">
                    <Badge variant={s.isActive ? 'green' : 'gray'}>{s.isActive ? 'Active' : 'Disabled'}</Badge>
                    <button onClick={() => openEditSubSkill(s)} className="p-1 hover:bg-slate-100 rounded text-slate-400" title="Edit"><Edit size={14} /></button>
                    <button onClick={() => confirmDelete('subskill', s)} className="p-1 hover:bg-red-50 rounded text-red-500" title="Delete"><Trash2 size={14} /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteConfirm.type}
        onClose={() => setDeleteConfirm({ type: null, item: null })}
        title={deleteConfirm.type === 'area' ? 'Delete Skill Area' : 'Delete Sub-Skill'}
        message={deleteConfirm.type === 'area'
          ? `Are you sure you want to delete "${deleteConfirm.item?.name}"? This area has ${subSkills.filter((s) => s.skillArea?._id === deleteConfirm.item._id || s.skillArea === deleteConfirm.item._id).length} sub-skill(s), which will also be deleted.`
          : `Are you sure you want to delete "${deleteConfirm.item?.name}"?`}
        loading={saving}
        variant="danger"
        onConfirm={executeDelete}
      />

      <Modal open={areaModal} onClose={() => setAreaModal(false)} title={editingArea ? 'Edit Skill Area' : 'Add Skill Area'} size="sm">
        <form onSubmit={areaForm.handleSubmit(onSaveArea)} className="space-y-4">
          <Input label="Name" required {...areaForm.register('name', { required: true })} />
          <Input label="Description" {...areaForm.register('description')} />
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-slate-700">Color</label>
            <input type="color" {...areaForm.register('color')} className="h-10 w-20 rounded border border-slate-300 cursor-pointer" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...areaForm.register('isActive')} />
            Active
          </label>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" type="button" onClick={() => setAreaModal(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editingArea ? 'Update' : 'Create'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={subModal} onClose={() => { setSubModal(false); setEditingSubSkill(null); }} title={editingSubSkill ? `Edit Sub-Skill` : `Add Sub-Skill to ${selected?.name}`} size="sm">
        <form onSubmit={subForm.handleSubmit(onSaveSubSkill)} className="space-y-4">
          <Input label="Sub-Skill Name" required {...subForm.register('name', { required: true })} />
          <Input label="Description" {...subForm.register('description')} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...subForm.register('isActive')} />
            Active
          </label>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" type="button" onClick={() => { setSubModal(false); setEditingSubSkill(null); }}>Cancel</Button>
            <Button type="submit" loading={saving}>{editingSubSkill ? 'Update' : 'Add'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
