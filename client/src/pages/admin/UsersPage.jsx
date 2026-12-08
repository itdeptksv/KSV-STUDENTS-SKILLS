import { useEffect, useState, useCallback, useRef } from 'react';
import { users as usersApi, classes as classesApi, skills as skillsApi } from '../../services';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import Modal from '../../components/common/Modal';
import Badge from '../../components/common/Badge';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import { PageLoader } from '../../components/common/Spinner';
import { Plus, Search, Edit, Power, Trash2, User, ImagePlus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { ROLE_LABELS } from '../../utils/helpers';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { uploadStaffPhoto, validatePhotoFile } from '../../services/staffPhoto';
import { useAuth } from '../../context/AuthContext';

const schema = z.object({
  name: z.string().min(2, 'Name required'),
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'Min 8 characters').optional().or(z.literal('')),
  role: z.enum(['admin', 'class_teacher', 'skill_teacher']),
  phone: z.string().optional(),
});

const ROLE_OPTIONS = [
  { value: 'admin', label: 'Admin / Principal' },
  { value: 'class_teacher', label: 'Class Teacher' },
  { value: 'skill_teacher', label: 'Skills Teacher' },
];

const ROLE_BADGE = { admin: 'blue', class_teacher: 'teal', skill_teacher: 'purple' };

export default function UsersPage() {
  const [data, setData] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionUser, setActionUser] = useState(null);

  // Staff photo state
  const fileInputRef = useRef(null);
  const [staffPhoto, setStaffPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [existingPhoto, setExistingPhoto] = useState(null);
  const [photoCleared, setPhotoCleared] = useState(false);
  const { user: currentUser } = useAuth();

  // Assignment states
  const [classList, setClassList] = useState([]);
  const [skillAreaList, setSkillAreaList] = useState([]);
  const [selectedClasses, setSelectedClasses] = useState([]);
  const [selectedSkillAreas, setSelectedSkillAreas] = useState([]);

  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { role: 'class_teacher' },
  });

  const selectedRole = watch('role');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, cRes, sRes] = await Promise.all([
        usersApi.list({ page, limit: 20, search, role: roleFilter }),
        classesApi.list().catch(() => ({ data: { data: [] } })),
        skillsApi.listAreas().catch(() => ({ data: { data: [] } })),
      ]);
      setData(uRes.data.data);
      setPagination(uRes.data.pagination);
      setClassList(cRes.data?.data || []);
      setSkillAreaList(sRes.data?.data || []);
    } catch { toast.error('Failed to load users'); }
    finally { setLoading(false); }
  }, [page, search, roleFilter]);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    setEditing(null);
    setSelectedClasses([]);
    setSelectedSkillAreas([]);
    setStaffPhoto(null);
    setPhotoPreview(null);
    setExistingPhoto(null);
    setPhotoCleared(false);
    reset({ name: '', email: '', password: '', role: 'class_teacher', phone: '' });
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setSelectedClasses(u.assignedClasses || []);
    setSelectedSkillAreas(u.assignedSkillAreas || []);
    setStaffPhoto(null);
    setPhotoPreview(null);
    setExistingPhoto(u.photo || u.profilePhoto || null);
    setPhotoCleared(false);
    reset({ name: u.name, email: u.email, password: '', role: u.role, phone: u.phone || '' });
    setModalOpen(true);
  };

  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const error = validatePhotoFile(file);
    if (error) { toast.error(error); return; }
    setStaffPhoto(file);
    setPhotoCleared(false);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const removePhoto = () => {
    setStaffPhoto(null);
    setPhotoPreview(null);
    setExistingPhoto(null);
    setPhotoCleared(true);
  };

  const toggleClassAssignment = (classId) => {
    setSelectedClasses((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  };

  const toggleSkillAreaAssignment = (areaId) => {
    setSelectedSkillAreas((prev) =>
      prev.includes(areaId) ? prev.filter((id) => id !== areaId) : [...prev, areaId]
    );
  };

  const onSubmit = async (values) => {
    setSaving(true);
    try {
      const payload = {
        ...values,
        assignedClasses: values.role === 'class_teacher' ? selectedClasses : [],
        assignedSkillAreas: values.role === 'skill_teacher' ? selectedSkillAreas : [],
      };

      // Upload staff photo to Firebase Storage (with local fallback only in LOCAL_MODE)
      let photoUrl;
      let photoStoragePath;
      let photoMeta;
      if (staffPhoto) {
        const uploaded = await uploadStaffPhoto(staffPhoto, editing?._id || values.email);
        photoUrl = uploaded.url;
        photoStoragePath = uploaded.storagePath;
        photoMeta = uploaded.meta;
      } else if (photoCleared) {
        photoUrl = '';
        photoStoragePath = '';
      } else if (existingPhoto) {
        photoUrl = existingPhoto;
      }
      if (photoUrl !== undefined) {
        payload.photo = photoUrl;
        payload.profilePhoto = photoUrl;
      }
      if (photoStoragePath !== undefined) {
        payload.photoStoragePath = photoStoragePath;
      }
      if (photoMeta) {
        payload.photoMeta = photoMeta;
      }

      if (editing) {
        const { password, ...rest } = payload;
        await usersApi.update(editing._id, rest);
        // If the current user updated their own photo, refresh the navbar live
        const isSelf = currentUser && (
          currentUser._id === editing._id ||
          (currentUser.email && currentUser.email.toLowerCase() === (editing.email || '').toLowerCase())
        );
        if (isSelf && photoUrl !== undefined) {
          window.dispatchEvent(new CustomEvent('staff-photo-updated', { detail: { photo: photoUrl } }));
        }
        toast.success('User updated successfully');
      } else {
        await usersApi.create(payload);
        toast.success('User created successfully');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to save');
    } finally { setSaving(false); }
  };

  const toggleActive = async (user) => {
    setActionUser(user._id);
    try {
      await usersApi.update(user._id, { isActive: !user.isActive });
      toast.success(user.isActive ? 'User deactivated successfully' : 'User activated successfully');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update account status');
    } finally {
      setActionUser(null);
    }
  };

  const confirmDelete = (user) => {
    setDeleteTarget(user);
  };

  const deleteUser = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await usersApi.remove(deleteTarget._id);
      toast.success('User permanently deleted');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete user');
    } finally {
      setSaving(false);
    }
  };

  const getAssignmentsDisplay = (u) => {
    if (u.role === 'admin') {
      return <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">All School Access</span>;
    }
    if (u.role === 'class_teacher') {
      if (!u.assignedClasses?.length) return <span className="text-xs text-amber-600 font-medium">None Assigned</span>;
      return (
        <div className="flex flex-wrap gap-1">
          {u.assignedClasses.map((cId) => {
            const cls = classList.find((c) => c._id === cId);
            return (
              <span key={cId} className="text-xs font-medium bg-teal-50 text-teal-700 px-2 py-0.5 rounded">
                {cls ? cls.name : cId}
              </span>
            );
          })}
        </div>
      );
    }
    if (u.role === 'skill_teacher') {
      if (!u.assignedSkillAreas?.length) return <span className="text-xs text-amber-600 font-medium">None Assigned</span>;
      return (
        <div className="flex flex-wrap gap-1">
          {u.assignedSkillAreas.map((aId) => {
            const area = skillAreaList.find((a) => a._id === aId);
            return (
              <span key={aId} className="text-xs font-medium bg-purple-50 text-purple-700 px-2 py-0.5 rounded">
                {area ? area.name : aId}
              </span>
            );
          })}
        </div>
      );
    }
    return <span className="text-xs text-slate-400">—</span>;
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Staff & Users</h1>
          <p className="text-sm text-slate-500 mt-1">Manage Admin, Class Teacher, and Skills Teacher accounts and assignments</p>
        </div>
        <Button onClick={openCreate}><Plus size={16} />Add User</Button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="p-4 border-b border-slate-100 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-48">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by name or email..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Roles</option>
            {Object.entries(ROLE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>

        {loading ? <PageLoader /> : data.length === 0 ? <EmptyState title="No users found" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Name</th>
                  <th className="px-4 py-3 text-left font-medium">Email</th>
                  <th className="px-4 py-3 text-left font-medium">Role</th>
                  <th className="px-4 py-3 text-left font-medium">Assignments</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-left font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">{u.name}</td>
                    <td className="px-4 py-3 text-slate-500">{u.email}</td>
                    <td className="px-4 py-3"><Badge variant={ROLE_BADGE[u.role] || 'gray'}>{ROLE_LABELS[u.role] || u.role}</Badge></td>
                    <td className="px-4 py-3">{getAssignmentsDisplay(u)}</td>
                    <td className="px-4 py-3"><Badge variant={u.isActive ? 'green' : 'red'}>{u.isActive ? 'Active' : 'Inactive'}</Badge></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => openEdit(u)} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500" title="Edit User">
                          <Edit size={15} />
                        </button>
                        <button
                          onClick={() => toggleActive(u)}
                          disabled={actionUser === u._id}
                          className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-xs font-medium ${
                            u.isActive
                              ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                              : 'border-green-200 bg-green-50 text-green-700 hover:bg-green-100'
                          }`}
                          title={u.isActive ? 'Deactivate account' : 'Activate account'}
                        >
                          <Power size={13} />
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          onClick={() => confirmDelete(u)}
                          className="p-1.5 hover:bg-red-50 rounded-lg text-red-600"
                          title="Delete Account Permanently"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="px-4"><Pagination pagination={pagination} onPageChange={setPage} /></div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Staff Account' : 'Add Staff Account'}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Full Name" required {...register('name')} error={errors.name?.message} />

          {/* Staff Profile Photo */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Staff Profile Photo</label>
            <div className="flex items-center gap-4">
              <span
                className="inline-flex shrink-0 rounded-full p-[2px]"
                style={{ background: 'linear-gradient(135deg, #f0d870 0%, #c8a84b 55%, #1e3a5f 100%)' }}
              >
                {photoPreview || existingPhoto ? (
                  <img
                    src={photoPreview || existingPhoto}
                    alt="Staff photo preview"
                    className="h-20 w-20 rounded-full object-cover border-2 border-white"
                  />
                ) : (
                  <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-white bg-[#1E3A5F] text-white">
                    <User size={28} />
                  </span>
                )}
              </span>
              <div className="space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="secondary" onClick={() => fileInputRef.current?.click()}>
                    <ImagePlus size={15} />
                    {photoPreview || existingPhoto ? 'Change Photo' : 'Upload Photo'}
                  </Button>
                  {(photoPreview || existingPhoto) && (
                    <button
                      type="button"
                      onClick={removePhoto}
                      className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <X size={14} />
                      Remove
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-400">JPG, JPEG, PNG or WEBP, up to 2MB</p>
              </div>
            </div>
          </div>

          <Input label="Email Address" type="email" required {...register('email')} error={errors.email?.message} />
          {!editing && <Input label="Password" type="password" required {...register('password')} error={errors.password?.message} />}
          <Select label="Role" required options={ROLE_OPTIONS} {...register('role')} error={errors.role?.message} />
          <Input label="Phone (Optional)" {...register('phone')} />

          {/* Conditional Class Assignment for Class Teacher */}
          {selectedRole === 'class_teacher' && (
            <div className="border border-teal-200 bg-teal-50/50 rounded-lg p-3.5 space-y-2">
              <label className="block text-xs font-semibold text-teal-900 uppercase tracking-wider">
                Assign Classes to Class Teacher
              </label>
              <p className="text-xs text-slate-500">
                Select the classes this teacher will manage. The teacher will ONLY be able to view and manage these classes and their students.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 max-h-40 overflow-y-auto">
                {classList.map((c) => (
                  <label key={c._id} className="flex items-center gap-2 p-2 bg-white rounded border border-slate-200 cursor-pointer hover:bg-slate-50 text-xs">
                    <input
                      type="checkbox"
                      checked={selectedClasses.includes(c._id)}
                      onChange={() => toggleClassAssignment(c._id)}
                      className="rounded text-teal-600 focus:ring-teal-500"
                    />
                    <span className="font-medium text-slate-700">{c.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Conditional Skill Area Assignment for Skills Teacher */}
          {selectedRole === 'skill_teacher' && (
            <div className="border border-purple-200 bg-purple-50/50 rounded-lg p-3.5 space-y-2">
              <label className="block text-xs font-semibold text-purple-900 uppercase tracking-wider">
                Assign Skill Areas to Skills Teacher
              </label>
              <p className="text-xs text-slate-500">
                Select the skill areas this teacher will manage. The teacher will ONLY be able to view, assess, and manage these assigned skills.
              </p>
              <div className="grid grid-cols-1 gap-2 pt-1 max-h-44 overflow-y-auto">
                {skillAreaList.map((a) => (
                  <label key={a._id} className="flex items-center gap-2 p-2 bg-white rounded border border-slate-200 cursor-pointer hover:bg-slate-50 text-xs">
                    <input
                      type="checkbox"
                      checked={selectedSkillAreas.includes(a._id)}
                      onChange={() => toggleSkillAreaAssignment(a._id)}
                      className="rounded text-purple-600 focus:ring-purple-500"
                    />
                    <span className="font-medium text-slate-700">{a.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? 'Update Account' : 'Create Account'}</Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteUser}
        title="Delete Staff Account"
        message={deleteTarget ? `Permanently delete "${deleteTarget.name}" (${deleteTarget.email})? This action cannot be undone.` : ''}
        loading={saving}
        variant="danger"
      />
    </div>
  );
}

