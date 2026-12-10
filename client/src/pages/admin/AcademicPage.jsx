import { useEffect, useState, useCallback } from 'react';
import { academic } from '../../services';
import { useForm } from 'react-hook-form';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';
import { PageLoader } from '../../components/common/Spinner';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { Plus, Lock, Unlock, Star, Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDate } from '../../utils/helpers';

// isCurrent may arrive as boolean true or (legacy records) the string
// 'true'; a stored 'false' string must not count as current.
const isCurrentYear = (y) => !!y && (y.isCurrent === true || y.isCurrent === 'true');
const CURRENT_YEAR_DELETE_MSG = 'Cannot delete the current academic year. Set another year as current first.';

export default function AcademicPage() {
  const [years, setYears] = useState([]);
  const [terms, setTerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [yearModal, setYearModal] = useState(false);
  const [editingYear, setEditingYear] = useState(null);
  const [termModal, setTermModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedYear, setSelectedYear] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const yearForm = useForm();
  const termForm = useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [y, t] = await Promise.all([academic.listYears(), academic.listTerms()]);
      const loadedYears = (y.data.data || []).map((yr) => ({ ...yr, isCurrent: isCurrentYear(yr) }));
      setYears(loadedYears);
      setTerms(t.data.data || []);
      const current = loadedYears.find((yr) => yr.isCurrent);
      if (current && !selectedYear) setSelectedYear(current._id);
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onCreateYear = async (values) => {
    setSaving(true);
    try {
      await academic.createYear(values);
      toast.success('Academic year created');
      setYearModal(false);
      yearForm.reset();
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const openEditYear = (y) => {
    setEditingYear(y);
    yearForm.reset({
      label: y.label,
      startDate: y.startDate ? String(y.startDate).slice(0, 10) : '',
      endDate: y.endDate ? String(y.endDate).slice(0, 10) : '',
    });
    setYearModal(true);
  };

  const onUpdateYear = async (values) => {
    if (!editingYear) return;
    setSaving(true);
    try {
      await academic.updateYear(editingYear._id, values);
      toast.success('Academic year updated');
      setYearModal(false);
      setEditingYear(null);
      yearForm.reset();
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const openDeleteYear = (y) => {
    setDeleteTarget(y);
  };

  const onDeleteYear = async () => {
    if (!deleteTarget) return;
    // Never fire the DELETE for the current year: the server rejects it
    // (400) and the failed request pollutes the console as a 404-style
    // error in production. Instruct the admin to move "current" first.
    if (isCurrentYear(deleteTarget)) {
      toast.error(CURRENT_YEAR_DELETE_MSG);
      setDeleteTarget(null);
      return;
    }
    setDeleteLoading(true);
    try {
      const deletedId = deleteTarget._id;
      await academic.deleteYear(deletedId);
      toast.success('Academic year deleted');
      setDeleteTarget(null);
      setYears((currentYears) => currentYears.filter((year) => year._id !== deletedId));
      setSelectedYear((currentYearId) => (currentYearId === deletedId ? null : currentYearId));
    } catch (err) { toast.error(err.response?.data?.message || err.message || 'Failed'); }
    finally { setDeleteLoading(false); }
  };

  const onCreateTerm = async (values) => {
    setSaving(true);
    try {
      await academic.createTerm({ ...values, academicYear: selectedYear });
      toast.success('Term created');
      setTermModal(false);
      termForm.reset();
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const setCurrent = async (id) => {
    try { await academic.setCurrentYear(id); toast.success('Current year updated'); load(); }
    catch (err) { toast.error(err.response?.data?.message || err.message || 'Failed to set current year'); }
  };

  const toggleLock = async (term) => {
    try {
      if (term.isLocked) await academic.unlockTerm(term._id);
      else await academic.lockTerm(term._id);
      toast.success(term.isLocked ? 'Term unlocked' : 'Term locked');
      load();
    } catch { toast.error('Failed'); }
  };

  const filteredTerms = terms.filter((t) => t.academicYear?._id === selectedYear || t.academicYear === selectedYear);

  if (loading) return <PageLoader />;

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-800 mb-6">Academic Years & Terms</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Years */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-800">Academic Years</h2>
            <Button size="sm" onClick={() => setYearModal(true)}><Plus size={14} />Add Year</Button>
          </div>
          <div className="divide-y divide-slate-100">
            {years.map((y) => (
              <div key={y._id} onClick={() => setSelectedYear(y._id)}
                className={`flex items-center justify-between px-5 py-3 cursor-pointer hover:bg-slate-50 ${selectedYear === y._id ? 'bg-blue-50' : ''}`}>
                <div>
                  <p className="font-medium text-slate-800">{y.label}</p>
                  <p className="text-xs text-slate-400">{formatDate(y.startDate)} – {formatDate(y.endDate)}</p>
                </div>
                <div className="flex items-center gap-2">
                  {y.isCurrent && <Badge variant="green">Current</Badge>}
                  {!y.isCurrent && (
                    <button onClick={(e) => { e.stopPropagation(); setCurrent(y._id); }}
                      className="p-1 hover:bg-slate-100 rounded text-slate-400" title="Set as current">
                      <Star size={14} />
                    </button>
                  )}
                  <button onClick={(e) => { e.stopPropagation(); openEditYear(y); }}
                    className="p-1 hover:bg-slate-100 rounded text-slate-400" title="Edit">
                    <Pencil size={14} />
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); if (isCurrentYear(y)) { toast.error(CURRENT_YEAR_DELETE_MSG); return; } openDeleteYear(y); }}
                    className={`p-1 rounded ${isCurrentYear(y) ? 'text-slate-300 cursor-not-allowed' : 'hover:bg-slate-100 text-red-400'}`} title={isCurrentYear(y) ? 'Cannot delete current year — set another year as current first' : 'Delete'}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Terms */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-800">Terms {selectedYear ? `— ${years.find((y) => y._id === selectedYear)?.label}` : ''}</h2>
            {selectedYear && <Button size="sm" onClick={() => setTermModal(true)}><Plus size={14} />Add Term</Button>}
          </div>
          <div className="divide-y divide-slate-100">
            {filteredTerms.length === 0 ? (
              <p className="px-5 py-8 text-sm text-slate-400 text-center">No terms for this year.</p>
            ) : filteredTerms.map((t) => (
              <div key={t._id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="font-medium text-slate-800">{t.name}</p>
                  <p className="text-xs text-slate-400">{formatDate(t.startDate)} – {formatDate(t.endDate)}</p>
                </div>
                <div className="flex items-center gap-2">
                  {t.isLocked && <Badge variant="red">Locked</Badge>}
                  <button onClick={() => toggleLock(t)} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500" title={t.isLocked ? 'Unlock' : 'Lock'}>
                    {t.isLocked ? <Unlock size={15} /> : <Lock size={15} />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal open={yearModal} onClose={() => { setYearModal(false); setEditingYear(null); yearForm.reset(); }} title={editingYear ? 'Edit Academic Year' : 'Add Academic Year'} size="sm">
        <form onSubmit={yearForm.handleSubmit(editingYear ? onUpdateYear : onCreateYear)} className="space-y-4">
          <Input label="Label (e.g. 2024-25)" required {...yearForm.register('label', { required: true })} />
          <Input label="Start Date" type="date" required {...yearForm.register('startDate', { required: true })} />
          <Input label="End Date" type="date" required {...yearForm.register('endDate', { required: true })} />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" type="button" onClick={() => { setYearModal(false); setEditingYear(null); yearForm.reset(); }}>Cancel</Button>
            <Button type="submit" loading={saving}>{editingYear ? 'Update' : 'Create'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={termModal} onClose={() => setTermModal(false)} title="Add Term" size="sm">
        <form onSubmit={termForm.handleSubmit(onCreateTerm)} className="space-y-4">
          <Input label="Term Name (e.g. Term 1)" required {...termForm.register('name', { required: true })} />
          <Input label="Term Number" type="number" min="1" max="3" required {...termForm.register('termNumber', { required: true, valueAsNumber: true })} />
          <Input label="Start Date" type="date" required {...termForm.register('startDate', { required: true })} />
          <Input label="End Date" type="date" required {...termForm.register('endDate', { required: true })} />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" type="button" onClick={() => setTermModal(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Add</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={onDeleteYear}
        title="Delete Academic Year"
        message={`Are you sure you want to delete "${deleteTarget?.label}"? This action cannot be undone.`}
        loading={deleteLoading}
      />
    </div>
  );
}
