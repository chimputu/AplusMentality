'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useUser, useClerk } from '@clerk/nextjs';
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
  CheckCircle,
  Shield,
  LogOut,
  Key,
  Link2,
  Copy,
  Check,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { updateInstitutionSlug, updateUniversityJoinSlug } from '@/lib/actions/institution-crud';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ui/confirm-modal';

interface AdminSettingsClientProps {
  institutionSlug?: string;
  institutionId?: string;
  universityJoinSlug?: string;
  universityId?: string;
  /** SUPER_ADMIN only: every university, selectable for join-slug management. */
  institutions?: Array<{ id: string; name: string; slug: string }>;
  isSuperAdmin?: boolean;
}

export default function AdminSettingsClient({ institutionSlug, institutionId, universityJoinSlug, universityId, institutions, isSuperAdmin }: AdminSettingsClientProps) {
  const { user } = useUser();
  const { signOut } = useClerk();
  const router = useRouter();
  const { theme, setTheme, systemTheme } = useTheme();
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [slugLoading, setSlugLoading] = useState(false);
  const [slugError, setSlugError] = useState('');
  const [slugSuccess, setSlugSuccess] = useState('');
  const [copied, setCopied] = useState(false);

  const [editSlug, setEditSlug] = useState(institutionSlug || universityJoinSlug || '');

  // Keep the slug field in sync when a SUPER_ADMIN switches university.
  useEffect(() => {
    queueMicrotask(() => { void setEditSlug(institutionSlug || universityJoinSlug || ''); });
  }, [institutionSlug, universityJoinSlug]);

  const [settings, setSettings] = useState({
    name: user?.fullName || user?.firstName || '',
    email: user?.emailAddresses?.[0]?.emailAddress || '',
    emailNotifications: true,
    pushNotifications: false,
    twoFactorAuth: false,
    sessionTimeout: '30',
  });

  const joinSlug = institutionSlug || universityJoinSlug || null;
  // window is undefined during SSR — server snapshot is '', client reads
  // the real origin after hydration (no mismatch, no effect setState).
  const origin = useSyncExternalStore(
    () => () => undefined,
    () => window.location.origin,
    () => '',
  );
  const joinLink = joinSlug && origin ? `${origin}/join/${joinSlug}` : null;

  const handleCopyLink = async () => {
    if (!joinLink) return;
    try {
      await navigator.clipboard.writeText(joinLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = joinLink;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSaveSlug = async () => {
    setSlugError('');
    setSlugSuccess('');
    setSlugLoading(true);
    try {
      if (institutionId) {
        await updateInstitutionSlug(institutionId, editSlug);
      } else if (universityId) {
        await updateUniversityJoinSlug(universityId, editSlug);
      }
      setSlugSuccess('Join slug updated successfully!');
      router.refresh();
      setTimeout(() => setSlugSuccess(''), 3000);
    } catch (err: unknown) {
      setSlugError((err instanceof Error ? err.message : String(err)) || 'Failed to update slug');
      setTimeout(() => setSlugError(''), 5000);
    } finally {
      setSlugLoading(false);
    }
  };

  const handleSave = async () => {
    setLoading(true);
    setSaved(false);

    try {
      const res = await fetch(`/api/users/${user?.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: settings.name }),
      });

      if (!res.ok) throw new Error('Failed to update profile');

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (error) {
      console.error('Error saving settings:', error);
      toast.error('Failed to save settings');
    } finally {
      setLoading(false);
    }
  };

  const handleThemeChange = async (newTheme: string) => {
    setTheme(newTheme);
    try {
      await fetch('/api/users/me/theme', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: newTheme }),
      });
    } catch (err) {
      console.error('Failed to save theme:', err);
    }
  };

  const handleLogout = async () => {
    try {
      // Purge service-worker caches and offline flashcards so no authenticated content survives sign-out
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        reg?.active?.postMessage({ type: 'CLEAR_CACHES' });
      }
      const { clearAllOfflineFlashcards } = await import('@/lib/study/offline-flashcards');
      clearAllOfflineFlashcards();
      await signOut();
      router.push('/sign-in');
    } catch (error) {
      console.error('Sign out failed:', error);
      toast.error('Failed to sign out. Please try again.');
    }
  };

  if (theme === undefined) {
    return <div className="text-center py-12">Loading...</div>;
  }

  const currentTheme = theme === 'system' ? systemTheme : theme;
  const isDark = currentTheme === 'dark';

  return (
    <div className="max-w-narrow mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          Admin Settings
        </h1>
        <p className="text-muted-foreground dark:text-muted-foreground text-sm">
          Manage your account and application settings
        </p>
      </div>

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
            <Input className="w-full" type="text" value={settings.name} onChange={(e) => setSettings({ ...settings, name: e.target.value }) } />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Email
            </label>
            <Input className="w-full cursor-not-allowed" type="email" value={settings.email} disabled />
          </div>
        </div>
      </section>

      {/* Notifications */}
      <section className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <Bell className="w-5 h-5 text-primary" />
          Notifications
        </h2>
        <div className="space-y-3">
          <div className="flex items-center justify-between py-2">
            <div>
              <p className="text-sm font-medium text-foreground">
                Email Notifications
              </p>
              <p className="text-xs text-muted-foreground">
                Receive email updates
              </p>
            </div>
            <button
              onClick={() =>
                setSettings({
                  ...settings,
                  emailNotifications: !settings.emailNotifications,
                })
              }
              className={`relative w-11 h-6 rounded-full transition ${
                settings.emailNotifications
                  ? 'bg-primary'
                  : 'bg-gray-300 dark:bg-muted'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition ${
                  settings.emailNotifications ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </div>
          <div className="flex items-center justify-between py-2 border-t border-border dark:border-border">
            <div>
              <p className="text-sm font-medium text-foreground">
                Push Notifications
              </p>
              <p className="text-xs text-muted-foreground">
                Browser notifications
              </p>
            </div>
            <button
              onClick={() =>
                setSettings({
                  ...settings,
                  pushNotifications: !settings.pushNotifications,
                })
              }
              className={`relative w-11 h-6 rounded-full transition ${
                settings.pushNotifications
                  ? 'bg-primary'
                  : 'bg-gray-300 dark:bg-muted'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition ${
                  settings.pushNotifications ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Appearance */}
      <section className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <Palette className="w-5 h-5 text-primary" />
          Appearance
        </h2>
        <div className="grid grid-cols-3 gap-4">
          <button
            onClick={() => handleThemeChange('light')}
            className={`p-4 rounded-xl border-2 transition ${
              theme === 'light'
                ? 'border-primary bg-primary-light'
                : 'border-border hover:border-control-border dark:hover:border-gray-600'
            }`}
          >
            <Sun className="w-8 h-8 mx-auto text-yellow-500" />
            <p className="text-sm font-medium text-foreground mt-2">
              Light
            </p>
          </button>
          <button
            onClick={() => handleThemeChange('dark')}
            className={`p-4 rounded-xl border-2 transition ${
              theme === 'dark'
                ? 'border-primary bg-primary-light'
                : 'border-border hover:border-control-border dark:hover:border-gray-600'
            }`}
          >
            <Moon className="w-8 h-8 mx-auto text-foreground" />
            <p className="text-sm font-medium text-foreground mt-2">
              Dark
            </p>
          </button>
          <button
            onClick={() => handleThemeChange('system')}
            className={`p-4 rounded-xl border-2 transition ${
              theme === 'system'
                ? 'border-primary bg-primary-light'
                : 'border-border hover:border-control-border dark:hover:border-gray-600'
            }`}
          >
            <Monitor className="w-8 h-8 mx-auto text-muted-foreground" />
            <p className="text-sm font-medium text-foreground mt-2">
              System
            </p>
          </button>
        </div>
        <p className="text-xs text-muted-foreground mt-3 text-center">
          Current:{' '}
          {theme === 'system'
            ? `${isDark ? 'Dark' : 'Light'} (System)`
            : theme}
        </p>
      </section>

      {/* Security */}
      <section className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <Shield className="w-5 h-5 text-primary" />
          Security
        </h2>
        <div className="space-y-3">
          <div className="flex items-center justify-between py-2">
            <div>
              <p className="text-sm font-medium text-foreground">
                Two-Factor Authentication
              </p>
              <p className="text-xs text-muted-foreground">
                Add an extra layer of security
              </p>
            </div>
            <button
              onClick={() =>
                setSettings({
                  ...settings,
                  twoFactorAuth: !settings.twoFactorAuth,
                })
              }
              className={`relative w-11 h-6 rounded-full transition ${
                settings.twoFactorAuth
                  ? 'bg-primary'
                  : 'bg-gray-300 dark:bg-muted'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition ${
                  settings.twoFactorAuth ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </div>
          <div className="flex items-center justify-between py-2 border-t border-border dark:border-border">
            <div>
              <p className="text-sm font-medium text-foreground">
                Session Timeout
              </p>
              <p className="text-xs text-muted-foreground">
                Auto logout after inactivity
              </p>
            </div>
            <select
              value={settings.sessionTimeout}
              onChange={(e) =>
                setSettings({ ...settings, sessionTimeout: e.target.value })
              }
              className="border border-control-border dark:border-border rounded-lg px-3 py-1.5 bg-white dark:bg-muted text-foreground text-base"
            >
              <option value="15">15 minutes</option>
              <option value="30">30 minutes</option>
              <option value="60">1 hour</option>
              <option value="120">2 hours</option>
            </select>
          </div>
        </div>
      </section>

      {/* Join Link */}
      <section className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <Link2 className="w-5 h-5 text-primary" />
          Join Link
        </h2>
        <p className="text-sm text-muted-foreground dark:text-muted-foreground mb-4">
          Share this link with students so they can join your institution directly.
        </p>

        {isSuperAdmin && institutions && institutions.length > 0 && (
          <div className="mb-4">
            <label className="block text-sm font-medium text-foreground mb-1.5">
              University (Platform Owner — select any university)
            </label>
            <select
              value={institutionId ?? universityId ?? ''}
              onChange={(e) => {
                if (e.target.value) {
                  router.push(`/admin/settings?institutionId=${e.target.value}`);
                }
              }}
              className="w-full border border-control-border dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-muted text-foreground text-sm"
              aria-label="Select university"
            >
              {institutions.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {joinLink ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Input className="flex-1 font-mono" type="text" value={joinLink} readOnly />
              <button
                onClick={handleCopyLink}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover transition min-h-11 text-sm font-medium shrink-0"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Edit Join Slug
              </label>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground shrink-0">/join/</span>
                <Input className="flex-1 font-mono" type="text" value={editSlug} onChange={(e) => setEditSlug(e.target.value.toLowerCase())} placeholder="unza-2024" />
                <Button variant="ghost" className="shrink-0" onClick={handleSaveSlug} disabled={slugLoading}>
                  {slugLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Save
                </Button>
              </div>
              {slugError && (
                <p className="mt-1.5 text-sm text-destructive">{slugError}</p>
              )}
              {slugSuccess && (
                <p className="mt-1.5 text-sm text-success">{slugSuccess}</p>
              )}
            </div>
          </div>
        ) : (
          <div className="p-3 bg-primary-light border border-primary/30 dark:border-primary/30 rounded-lg">
            <p className="text-sm text-primary dark:text-primary">
              No join slug configured yet. Contact the Super Admin to set up your institution&apos;s join link.
            </p>
          </div>
        )}
      </section>

      {/* Account */}
      <section className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <Key className="w-5 h-5 text-primary" />
          Account
        </h2>
        <div className="space-y-3">
          <button
            onClick={() => setShowSignOutConfirm(true)}
            className="w-full flex items-center justify-center gap-2 bg-red-50 dark:bg-destructive/10 text-destructive hover:bg-destructive/10 dark:hover:bg-red-900/50 px-4 py-3 rounded-lg transition font-medium min-h-11"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </section>

      {/* Save Button */}
      <div className="flex items-center justify-between">
        {saved && (
          <span className="flex items-center gap-2 text-sm text-success">
            <CheckCircle className="w-4 h-4" />
            Settings saved!
          </span>
        )}
        <button
          onClick={handleSave}
          disabled={loading}
          className="ml-auto bg-primary text-white px-6 py-2.5 rounded-lg hover:bg-primary-hover transition flex items-center gap-2 disabled:opacity-50 font-medium min-h-11"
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
    </div>
  );
}
