import { useEffect, useState, useCallback } from 'react';
import { settings as settingsApi } from '../../services';
import { useForm } from 'react-hook-form';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { PageLoader } from '../../components/common/Spinner';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { writePing, readRtdb } from '../../services/realtimeDb';

const DEFAULT_SETTINGS = [
  { key: 'school_name', label: 'School Name', defaultValue: 'Kanchi' },
  { key: 'portal_name', label: 'Portal Name', defaultValue: 'Kanchi Skill Education' },
  { key: 'upload_max_mb', label: 'Max Upload Size (MB)', defaultValue: '5' },
  { key: 'assessment_approval_required', label: 'Assessment Approval Required (true/false)', defaultValue: 'true' },
  { key: 'parent_access_enabled', label: 'Parent Access Enabled (true/false)', defaultValue: 'true' },
  { key: 'student_access_enabled', label: 'Student Access Enabled (true/false)', defaultValue: 'true' },
];

function RtdbPing() {
  const { user } = useAuth();
  const [status, setStatus] = useState('idle'); // idle | writing | ok | error
  const [result, setResult] = useState(null);

  const runPing = useCallback(async () => {
    if (!user?.id) return;
    setStatus('writing');
    setResult(null);
    try {
      await writePing(user.id);
      const val = await readRtdb(`_ping/${user.id}`);
      setResult(val);
      setStatus('ok');
    } catch (err) {
      setStatus('error');
      setResult(String(err.message ?? err));
    }
  }, [user]);

  const badge = { idle: 'bg-slate-100 text-slate-500', writing: 'bg-yellow-100 text-yellow-700', ok: 'bg-green-100 text-green-700', error: 'bg-red-100 text-red-700' }[status];
  const label = { idle: 'Not tested', writing: 'Testing…', ok: 'Connected ✓', error: 'Failed ✗' }[status];

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 max-w-2xl mt-6">
      <h2 className="text-base font-semibold text-slate-700 mb-3">Firebase Realtime Database</h2>
      <p className="text-sm text-slate-500 mb-4">
        Writes a timestamped ping to <code className="bg-slate-100 px-1 rounded">_ping/{user?.id}</code> then reads it back.
      </p>
      <div className="flex items-center gap-4">
        <Button onClick={runPing} loading={status === 'writing'} type="button">Run Ping</Button>
        <span className={`text-xs font-medium px-2 py-1 rounded ${badge}`}>{label}</span>
      </div>
      {result && (
        <pre className="mt-4 text-xs bg-slate-50 border border-slate-200 rounded p-3 overflow-x-auto">
          {JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { register, handleSubmit, reset } = useForm();

  useEffect(() => {
    settingsApi.get()
      .then((res) => {
        const data = res.data.data || {};
        const defaults = {};
        DEFAULT_SETTINGS.forEach((s) => { defaults[s.key] = data[s.key] ?? s.defaultValue; });
        reset(defaults);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [reset]);

  const onSubmit = async (values) => {
    setSaving(true);
    try {
      for (const [key, value] of Object.entries(values)) {
        await settingsApi.set({ key, value });
      }
      toast.success('Settings saved');
    } catch { toast.error('Failed to save settings'); }
    finally { setSaving(false); }
  };

  if (loading) return <PageLoader />;

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-800 mb-6">Application Settings</h1>
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 max-w-2xl">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {DEFAULT_SETTINGS.map((s) => (
            <Input key={s.key} label={s.label} {...register(s.key)} />
          ))}
          <div className="pt-2">
            <Button type="submit" loading={saving}>Save Settings</Button>
          </div>
        </form>
      </div>
      <RtdbPing />
    </div>
  );
}
