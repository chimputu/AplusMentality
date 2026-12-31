'use client';
import { Input } from '@/components/ui/input';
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
import { Textarea } from '@/components/ui/textarea';
import ConfirmModal from '@/components/ui/confirm-modal';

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
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [showDeleteAccountConfirm, setShowDeleteAccountConfirm] = useState(false);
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
    queueMicrotask(() => { void setMounted(true); });
    fetch('/api/users/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const u = data?.user;
        if (!u) return;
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
      })
      .catch((err) => {
        console.error('Failed to fetch academic profile:', err);
      });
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
      const data: Record<string, unknown> = {};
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
    } catch (error: unknown) {
      console.error('Error saving academic profile:', error);
      toast.error((error instanceof Error ? error.message : String(error)) || 'Failed to update academic profile');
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

  const handleLogout = () => {
    // Clerk handles logout
    window.location.href = '/sign-out';
  };

  if (!mounted) {
    return <div className="text-center py-12">Loading...</div>;
  }

  const currentTheme = theme === 'system' ? systemTheme : theme;
  const isDark = currentTheme === 'dark';

  return (
    <div className="max-w-narrow mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Settings</h1>
        <p className="text-muted-foreground text-sm">Manage your account preferences</p>
      </div>

      {/* Success Message */}
      {saved && (
        <div className="bg-green-50 dark:bg-success-bg border border-success/30 dark:border-green-700 text-success dark:text-success px-4 py-3 rounded-lg flex items-center gap-2">
          <CheckCircle className="w-5 h-5" />
          Settings saved successfully!
        </div>
      )}

      {/* Profile Section */}
      <section className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <User className="w-5 h-5 text-primary" />
          Profile
        </h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Display Name
            </label>
            <Input className="w-full" type="text" value={settings.name} onChange={(e) => setSettings({ ...settings, name: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Email
            </label>
            <Input className="w-full cursor-not-allowed" type="email" value={settings.email} disabled />
            <p className="text-xs text-muted-foreground mt-1">
              Email cannot be changed here. Use the account menu in the header or contact support.
            </p>
          </div>
        </div>
      </section>

      {/* Academic Profile Section */}
      {academicProfile && (
        <section className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-primary" />
            Academic Profile
          </h2>

          {academicSaved && (
            <div className="mb-4 bg-green-50 dark:bg-success-bg border border-success/30 dark:border-green-700 text-success dark:text-success px-4 py-2 rounded-lg flex items-center gap-2 text-sm">
              <CheckCircle className="w-4 h-4" />
              Academic profile updated!
            </div>
          )}

          <div className="space-y-4">
            {/* Institution/University */}
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">
                Institution
              </label>
              <p className="text-sm text-foreground">
                {academicProfile.institutionName || 'Not set'}
              </p>
            </div>

            {/* Programme */}
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">
                Programme
              </label>
              <p className="text-sm text-foreground">
                {academicProfile.programmeName || 'Not set'}
              </p>
            </div>

            {/* Branch */}
            {academicProfile.branchName && (
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1">
                  Branch
                </label>
                <p className="text-sm text-foreground">
                  {academicProfile.branchName}
                </p>
              </div>
            )}

            <div className="border-t border-border dark:border-border pt-4">
              <h3 className="text-sm font-medium text-foreground mb-3">
                Change Academic Year
              </h3>

              <div className="grid grid-cols-2 gap-4">
                {/* Year */}
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Year
                  </label>
                  <div className="flex gap-2">
                    <Input className="flex-1" type="number" min="1" max="10" value={editYear} onChange={(e) => setEditYear(e.target.value)} />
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
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Period
                  </label>
                  <select
                    value={editPeriod || ''}
                    onChange={(e) => setEditPeriod(e.target.value)}
                    className="w-full border border-control-border dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition"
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
                className="mt-4 w-full bg-primary text-white py-2.5 rounded-lg hover:bg-primary-hover transition flex items-center justify-center gap-2 disabled:opacity-50 font-medium"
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
      <section className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-primary" />
          Change Institution
        </h2>
        <p className="text-sm text-muted-foreground mb-4">
          Your institution can only be changed with admin approval. Submit a request below.
        </p>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">New Institution</label>
            <select
              value={newInstitutionId}
              onChange={(e) => { setNewInstitutionId(e.target.value); loadProgrammes(e.target.value); }}
              className="w-full border border-control-border dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition"
            >
              <option value="">Select institution</option>
              {instOptions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">New Programme (optional)</label>
            <select
              value={newProgrammeId}
              onChange={(e) => setNewProgrammeId(e.target.value)}
              disabled={!newInstitutionId}
              className="w-full border border-control-border dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition disabled:opacity-50"
            >
              <option value="">Select programme</option>
              {progOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Reason</label>
            <Textarea className="w-full" value={changeReason} onChange={(e) => setChangeReason(e.target.value)} rows={3} maxLength={1000} placeholder="Why are you requesting this change?" />
          </div>
          {changeMsg && <p className="text-sm text-muted-foreground dark:text-gray-300">{changeMsg}</p>}
          <button
            onClick={handleChangeRequest}
            disabled={changeBusy || !newInstitutionId}
            className="w-full bg-primary text-white py-2.5 rounded-lg hover:bg-primary-hover transition flex items-center justify-center gap-2 disabled:opacity-50 font-medium"
          >
            {changeBusy ? <><Loader2 className="w-4 h-4 animate-spin" /> Submitting...</> : 'Submit Change Request'}
          </button>
          {changeHistory.length > 0 && (
            <div className="border-t border-border dark:border-border pt-4">
              <h3 className="text-sm font-medium text-foreground mb-2">Your requests</h3>
              <ul className="space-y-1.5 text-sm text-muted-foreground">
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
      <section className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <Bell className="w-5 h-5 text-primary" />
          Notifications
        </h2>
        <div className="space-y-3">
          <div className="flex items-center justify-between py-2">
            <div>
              <p className="text-sm font-medium text-foreground">Email Notifications</p>
              <p className="text-xs text-muted-foreground">Receive email updates about announcements</p>
            </div>
            <button
              onClick={() => setSettings({ ...settings, emailNotifications: !settings.emailNotifications })}
              className={`relative w-11 h-6 rounded-full transition ${
                settings.emailNotifications ? 'bg-primary' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <span className={`absolute top-1 left-1 w-4 h-4 bg-card rounded-full transition ${
                settings.emailNotifications ? 'translate-x-5' : ''
              }`} />
            </button>
          </div>
          <div className="flex items-center justify-between py-2 border-t border-border dark:border-border">
            <div>
              <p className="text-sm font-medium text-foreground">Push Notifications</p>
              <p className="text-xs text-muted-foreground">Receive push notifications in browser</p>
            </div>
            <button
              onClick={() => setSettings({ ...settings, pushNotifications: !settings.pushNotifications })}
              className={`relative w-11 h-6 rounded-full transition ${
                settings.pushNotifications ? 'bg-primary' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <span className={`absolute top-1 left-1 w-4 h-4 bg-card rounded-full transition ${
                settings.pushNotifications ? 'translate-x-5' : ''
              }`} />
            </button>
          </div>
        </div>
      </section>

      {/* Appearance Section */}
      <section className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <Palette className="w-5 h-5 text-primary" />
          Appearance
        </h2>
        <div className="grid grid-cols-3 gap-4">
          <button
            onClick={() => setTheme('light')}
            className={`p-4 rounded-xl border-2 transition ${
              theme === 'light'
                ? 'border-primary bg-primary-light'
                : 'border-border hover:border-control-border dark:hover:border-gray-600'
            }`}
          >
            <Sun className="w-8 h-8 mx-auto text-yellow-500" />
            <p className="text-sm font-medium text-foreground mt-2">Light</p>
          </button>
          <button
            onClick={() => setTheme('dark')}
            className={`p-4 rounded-xl border-2 transition ${
              theme === 'dark'
                ? 'border-primary bg-primary-light'
                : 'border-border hover:border-control-border dark:hover:border-gray-600'
            }`}
          >
            <Moon className="w-8 h-8 mx-auto text-foreground" />
            <p className="text-sm font-medium text-foreground mt-2">Dark</p>
          </button>
          <button
            onClick={() => setTheme('system')}
            className={`p-4 rounded-xl border-2 transition ${
              theme === 'system'
                ? 'border-primary bg-primary-light'
                : 'border-border hover:border-control-border dark:hover:border-gray-600'
            }`}
          >
            <Monitor className="w-8 h-8 mx-auto text-muted-foreground" />
            <p className="text-sm font-medium text-foreground mt-2">System</p>
          </button>
        </div>
        <p className="text-xs text-muted-foreground mt-3 text-center">
          Current: {theme === 'system' ? `${isDark ? 'Dark' : 'Light'} (System)` : theme}
        </p>
      </section>

      {/* Account Section */}
      <section className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <Shield className="w-5 h-5 text-primary" />
          Account
        </h2>
        <div className="space-y-3">
          <button
            onClick={() => setShowSignOutConfirm(true)}
            className="w-full flex items-center justify-center gap-2 bg-red-50 dark:bg-destructive/10 text-destructive hover:bg-destructive/10 dark:hover:bg-red-900/50 px-4 py-3 rounded-lg transition font-medium"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
          <button
            onClick={() => setShowDeleteAccountConfirm(true)}
            className="w-full flex items-center justify-center gap-2 bg-muted dark:bg-gray-700 text-muted-foreground hover:bg-muted dark:hover:bg-gray-600 px-4 py-3 rounded-lg transition"
          >
            <Trash2 className="w-4 h-4" />
            Delete Account
          </button>
        </div>
      </section>

      {/* Save Button */}
      <div className="flex items-center justify-between">
        {saved && (
          <span className="flex items-center gap-2 text-sm text-success">
            <CheckCircle className="w-4 h-4" />
            Settings saved successfully!
          </span>
        )}
        <button
          onClick={handleSave}
          disabled={loading}
          className="ml-auto bg-primary text-white px-6 py-2.5 rounded-lg hover:bg-primary-hover transition flex items-center gap-2 disabled:opacity-50 font-medium"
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

      <ConfirmModal
        open={showSignOutConfirm}
        onOpenChange={setShowSignOutConfirm}
        title="Sign out?"
        description="Are you sure you want to sign out?"
        confirmLabel="Sign Out"
        variant="default"
        onConfirm={handleLogout}
      />
      <ConfirmModal
        open={showDeleteAccountConfirm}
        onOpenChange={setShowDeleteAccountConfirm}
        title="Delete account?"
        description="Are you sure you want to delete your account? This cannot be undone."
        confirmLabel="Delete Account"
        variant="destructive"
        onConfirm={() => {
          toast.success('Account deletion request sent. Contact support for assistance.');
        }}
      />
    </div>
  );
}