'use client';
import { useState, useEffect } from 'react';
import { useUser } from '@clerk/nextjs';
import { useTheme } from 'next-themes';
import { 
  User, 
  Bell, 
  Palette,
  Moon,
  Sun,
  Monitor,
  Save,
  Loader2,
  Mail,
  CheckCircle,
  Shield,
  LogOut,
  Trash2,
  GraduationCap,
  ArrowUp
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

interface AcademicProfile {
  year: number | null;
  period: string | null;
  institutionId: string | null;
  programmeId: string | null;
  branchId: string | null;
  institutionName?: string | null;
  programmeName?: string | null;
  branchName?: string | null;
}

export default function StudentSettingsPage() {
  const { user } = useUser();
  const router = useRouter();
  const { theme, setTheme, systemTheme } = useTheme();
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [academicLoading, setAcademicLoading] = useState(false);
  const [academicSaved, setAcademicSaved] = useState(false);
  
  const [settings, setSettings] = useState({
    name: user?.fullName || user?.firstName || '',
    email: user?.emailAddresses?.[0]?.emailAddress || '',
    emailNotifications: true,
    pushNotifications: false,
  });

  const [academicProfile, setAcademicProfile] = useState<AcademicProfile | null>(null);
  const [editYear, setEditYear] = useState('');
  const [editPeriod, setEditPeriod] = useState('');

  // Institution-change request (moved here from the removed student profile page)
  const [instOptions, setInstOptions] = useState<Array<{ id: string; name: string }>>([]);
  const [progOptions, setProgOptions] = useState<Array<{ id: string; name: string }>>([]);
  const [changeHistory, setChangeHistory] = useState<Array<{
    id: string; status: string; createdAt: string;
    newInstitution?: { name: string } | null;
    newProgramme?: { name: string } | null;
  }>>([]);
  const [newInstitutionId, setNewInstitutionId] = useState('');
  const [newProgrammeId, setNewProgrammeId] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [changeBusy, setChangeBusy] = useState(false);
  const [changeMsg, setChangeMsg] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    fetchAcademicProfile();
    fetch('/api/institutions/picker').then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (d?.data) setInstOptions(d.data);
    }).catch(() => {});
    fetch('/api/institution-change-request').then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (d?.requests) setChangeHistory(d.requests);
    }).catch(() => {});
  }, []);

  const loadProgrammes = async (institutionId: string) => {
    setNewProgrammeId('');
    setProgOptions([]);
    if (!institutionId) return;
    try {
      const res = await fetch(`/api/institutions/${institutionId}/programmes`);
      if (res.ok) {
        const d = await res.json();
        setProgOptions(d.data || []);
      }
    } catch { /* picker is best-effort */ }
  };

  const handleChangeRequest = async () => {
    if (!newInstitutionId) { setChangeMsg('Select a new institution first.'); return; }
    setChangeBusy(true);
    setChangeMsg(null);
    try {
      const res = await fetch('/api/institution-change-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newInstitutionId,
          newProgrammeId: newProgrammeId || undefined,
          reason: changeReason || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to submit request');
      setChangeMsg('Request submitted — an admin will review it.');
      setChangeReason('');
      const hist = await fetch('/api/institution-change-request').then((r) => (r.ok ? r.json() : null));
      if (hist?.requests) setChangeHistory(hist.requests);
    } catch (err) {
      setChangeMsg(err instanceof Error ? err.message : 'Failed to submit request');
    } finally {
      setChangeBusy(false);
    }
  };

  const fetchAcademicProfile = async () => {
    try {
      const res = await fetch('/api/users/me');
      if (res.ok) {
        const data = await res.json();
        const u = data.user;
        setAcademicProfile({
          year: u.year,
          period: u.period,
          institutionId: u.institutionId,
          programmeId: u.programmeId,
          branchId: u.branchId,
          institutionName: u.institution?.name || null,
          programmeName: u.programme?.name || null,
          branchName: u.branch?.name || null,
        });
        if (u.year) setEditYear(String(u.year));
        if (u.period) setEditPeriod(u.period);
      }
    } catch (err) {
      console.error('Failed to fetch academic profile:', err);
    }
  };

  const handleSave = async () => {
    setLoading(true);
    setSaved(false);
    
    try {
      // Update user profile via API
      const res = await fetch(`/api/users/${user?.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          name: settings.name,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to update profile');
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (error) {
      console.error('Error saving settings:', error);
      toast.error('Failed to save settings');
    } finally {
      setLoading(false);
    }
  };

  const handleAcademicSave = async () => {
    setAcademicLoading(true);
    setAcademicSaved(false);

    try {
      const data: any = {};
      if (editYear) data.year = parseInt(editYear);
      if (editPeriod !== undefined) data.period = editPeriod || null;

      const res = await fetch('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to update academic profile');
      }

      setAcademicSaved(true);
      setTimeout(() => setAcademicSaved(false), 3000);
      router.refresh();
    } catch (error: any) {
      console.error('Error saving academic profile:', error);
      toast.error(error.message || 'Failed to update academic profile');
    } finally {
      setAcademicLoading(false);
    }
  };

  const handleUpgradeYear = () => {
    if (academicProfile && academicProfile.year !== null && academicProfile.year !== undefined) {
      const newYear = academicProfile.year + 1;
      setEditYear(String(newYear));
      // Reset period to 1 when upgrading year
      setEditPeriod('1');
    }
  };

  const handleLogout = async () => {
    if (confirm('Are you sure you want to sign out?')) {
      // Clerk handles logout
      window.location.href = '/sign-out';
    }
  };

  if (!mounted) {
    return <div className="text-center py-12">Loading...</div>;
  }

  const currentTheme = theme === 'system' ? systemTheme : theme;
  const isDark = currentTheme === 'dark';

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Settings</h1>
        <p className="text-gray-600 dark:text-gray-400 text-sm">Manage your account preferences</p>
      </div>

      {/* Success Message */}
      {saved && (
        <div className="bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-700 text-green-700 dark:text-green-400 px-4 py-3 rounded-lg flex items-center gap-2">
          <CheckCircle className="w-5 h-5" />
          Settings saved successfully!
        </div>
      )}

      {/* Profile Section */}
      <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4 flex items-center gap-2">
          <User className="w-5 h-5 text-blue-500" />
          Profile
        </h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Display Name
            </label>
            <input
              type="text"
              value={settings.name}
              onChange={(e) => setSettings({ ...settings, name: e.target.value })}
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-4 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Email
            </label>
            <input
              type="email"
              value={settings.email}
              disabled
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-4 py-2 bg-gray-50 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed"
            />
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
              Email cannot be changed here. Update it in Clerk dashboard.
            </p>
          </div>
        </div>
      </section>

      {/* Academic Profile Section */}
      {academicProfile && (
        <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-blue-500" />
            Academic Profile
          </h2>

          {academicSaved && (
            <div className="mb-4 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-700 text-green-700 dark:text-green-400 px-4 py-2 rounded-lg flex items-center gap-2 text-sm">
              <CheckCircle className="w-4 h-4" />
              Academic profile updated!
            </div>
          )}

          <div className="space-y-4">
            {/* Institution/University */}
            <div>
              <label className="block text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                Institution
              </label>
              <p className="text-sm text-gray-900 dark:text-gray-100">
                {academicProfile.institutionName || 'Not set'}
              </p>
            </div>

            {/* Programme */}
            <div>
              <label className="block text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                Programme
              </label>
              <p className="text-sm text-gray-900 dark:text-gray-100">
                {academicProfile.programmeName || 'Not set'}
              </p>
            </div>

            {/* Branch */}
            {academicProfile.branchName && (
              <div>
                <label className="block text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Branch
                </label>
                <p className="text-sm text-gray-900 dark:text-gray-100">
                  {academicProfile.branchName}
                </p>
              </div>
            )}

            <div className="border-t border-gray-100 dark:border-gray-700 pt-4">
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                Change Academic Year
              </h3>

              <div className="grid grid-cols-2 gap-4">
                {/* Year */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Year
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={editYear}
                      onChange={(e) => setEditYear(e.target.value)}
                      className="flex-1 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                    />
                    <button
                      type="button"
                      onClick={handleUpgradeYear}
                      title="Upgrade to next year"
                      className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition flex items-center gap-1 text-sm"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Period */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Period
                  </label>
                  <select
                    value={editPeriod || ''}
                    onChange={(e) => setEditPeriod(e.target.value)}
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                  >
                    <option value="">Select period</option>
                    <option value="1">Period 1</option>
                    <option value="2">Period 2</option>
                    <option value="3">Period 3</option>
                  </select>
                </div>
              </div>

              <button
                onClick={handleAcademicSave}
                disabled={academicLoading}
                className="mt-4 w-full bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700 transition flex items-center justify-center gap-2 disabled:opacity-50 font-medium"
              >
                {academicLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Update Academic Profile
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Institution Change Request Section */}
      <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4 flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-blue-500" />
          Change Institution
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Your institution can only be changed with admin approval. Submit a request below.
        </p>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">New Institution</label>
            <select
              value={newInstitutionId}
              onChange={(e) => { setNewInstitutionId(e.target.value); loadProgrammes(e.target.value); }}
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
            >
              <option value="">Select institution</option>
              {instOptions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">New Programme (optional)</label>
            <select
              value={newProgrammeId}
              onChange={(e) => setNewProgrammeId(e.target.value)}
              disabled={!newInstitutionId}
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-50"
            >
              <option value="">Select programme</option>
              {progOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Reason</label>
            <textarea
              value={changeReason}
              onChange={(e) => setChangeReason(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Why are you requesting this change?"
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
            />
          </div>
          {changeMsg && <p className="text-sm text-gray-600 dark:text-gray-300">{changeMsg}</p>}
          <button
            onClick={handleChangeRequest}
            disabled={changeBusy || !newInstitutionId}
            className="w-full bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700 transition flex items-center justify-center gap-2 disabled:opacity-50 font-medium"
          >
            {changeBusy ? <><Loader2 className="w-4 h-4 animate-spin" /> Submitting...</> : 'Submit Change Request'}
          </button>
          {changeHistory.length > 0 && (
            <div className="border-t border-gray-100 dark:border-gray-700 pt-4">
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Your requests</h3>
              <ul className="space-y-1.5 text-sm text-gray-600 dark:text-gray-400">
                {changeHistory.map((r) => (
                  <li key={r.id} className="flex items-center justify-between">
                    <span>{r.newInstitution?.name || '—'}{r.newProgramme?.name ? ` · ${r.newProgramme.name}` : ''}</span>
                    <span className="font-medium">{r.status}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Notifications Section */}
      <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4 flex items-center gap-2">
          <Bell className="w-5 h-5 text-blue-500" />
          Notifications
        </h2>
        <div className="space-y-3">
          <div className="flex items-center justify-between py-2">
            <div>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Email Notifications</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Receive email updates about announcements</p>
            </div>
            <button
              onClick={() => setSettings({ ...settings, emailNotifications: !settings.emailNotifications })}
              className={`relative w-11 h-6 rounded-full transition ${
                settings.emailNotifications ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <span className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition ${
                settings.emailNotifications ? 'translate-x-5' : ''
              }`} />
            </button>
          </div>
          <div className="flex items-center justify-between py-2 border-t border-gray-100 dark:border-gray-700">
            <div>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Push Notifications</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Receive push notifications in browser</p>
            </div>
            <button
              onClick={() => setSettings({ ...settings, pushNotifications: !settings.pushNotifications })}
              className={`relative w-11 h-6 rounded-full transition ${
                settings.pushNotifications ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <span className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition ${
                settings.pushNotifications ? 'translate-x-5' : ''
              }`} />
            </button>
          </div>
        </div>
      </section>

      {/* Appearance Section */}
      <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4 flex items-center gap-2">
          <Palette className="w-5 h-5 text-blue-500" />
          Appearance
        </h2>
        <div className="grid grid-cols-3 gap-4">
          <button
            onClick={() => setTheme('light')}
            className={`p-4 rounded-xl border-2 transition ${
              theme === 'light'
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
            }`}
          >
            <Sun className="w-8 h-8 mx-auto text-yellow-500" />
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mt-2">Light</p>
          </button>
          <button
            onClick={() => setTheme('dark')}
            className={`p-4 rounded-xl border-2 transition ${
              theme === 'dark'
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
            }`}
          >
            <Moon className="w-8 h-8 mx-auto text-gray-700 dark:text-gray-300" />
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mt-2">Dark</p>
          </button>
          <button
            onClick={() => setTheme('system')}
            className={`p-4 rounded-xl border-2 transition ${
              theme === 'system'
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
            }`}
          >
            <Monitor className="w-8 h-8 mx-auto text-gray-500" />
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mt-2">System</p>
          </button>
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-3 text-center">
          Current: {theme === 'system' ? `${isDark ? 'Dark' : 'Light'} (System)` : theme}
        </p>
      </section>

      {/* Account Section */}
      <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4 flex items-center gap-2">
          <Shield className="w-5 h-5 text-blue-500" />
          Account
        </h2>
        <div className="space-y-3">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 px-4 py-3 rounded-lg transition font-medium"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
          <button
            onClick={() => {
              if (confirm('Are you sure you want to delete your account? This cannot be undone.')) {
                toast.success('Account deletion request sent. Contact support for assistance.');
              }
            }}
            className="w-full flex items-center justify-center gap-2 bg-gray-50 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-600 px-4 py-3 rounded-lg transition"
          >
            <Trash2 className="w-4 h-4" />
            Delete Account
          </button>
        </div>
      </section>

      {/* Save Button */}
      <div className="flex items-center justify-between">
        {saved && (
          <span className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
            <CheckCircle className="w-4 h-4" />
            Settings saved successfully!
          </span>
        )}
        <button
          onClick={handleSave}
          disabled={loading}
          className="ml-auto bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 transition flex items-center gap-2 disabled:opacity-50 font-medium"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              Save Settings
            </>
          )}
        </button>
      </div>
    </div>
  );
}