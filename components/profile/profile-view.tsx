'use client';

// Profile page view (/profile) — all-roles account surface inside the
// dashboard shell. Header card + tab bar on top; Personal Info tab shows
// the editable Personal Information form beside Account & Security, with
// functional Security / Notifications / Preferences panels.
import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useClerk, useUser } from '@clerk/nextjs';
import { useTheme } from 'next-themes';
import {
  Check,
  CheckCircle2,
  Loader2,
  Monitor,
  Moon,
  Shield,
  SquarePen,
  Sun,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export interface ProfileSession {
  id: string;
  isCurrent: boolean;
  deviceLabel: string;
  locationLabel: string;
  lastActiveAt: number;
}

export interface ProfileViewProps {
  fullName: string;
  email: string;
  imageUrl: string | null;
  roleLabel: string;
  subtitle: string;
  institutionName: string;
  twoFactorEnabled: boolean;
  sessions: ProfileSession[];
}

type ProfileTab = 'personal' | 'security' | 'notifications' | 'preferences';

const TABS: Array<{ id: ProfileTab; label: string }> = [
  { id: 'personal', label: 'Personal Info' },
  { id: 'security', label: 'Security' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'preferences', label: 'Preferences' },
];

const inputClassName =
  'w-full bg-input border border-control-border rounded-lg px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-primary disabled:bg-muted disabled:text-muted-foreground';

const labelClassName = 'block text-xs font-medium text-muted-foreground mb-1.5';

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full transition-colors',
        checked ? 'bg-primary' : 'bg-border',
      )}
    >
      <span
        className={cn(
          'absolute top-1 left-1 size-4 rounded-full bg-card shadow-sm transition-transform',
          checked && 'translate-x-5',
        )}
      />
    </button>
  );
}

export function ProfileView({
  fullName,
  email,
  imageUrl,
  roleLabel,
  subtitle,
  institutionName,
  twoFactorEnabled,
  sessions,
}: ProfileViewProps) {
  const router = useRouter();
  const { signOut } = useClerk();
  const { user: clerkUser } = useUser();
  const { theme, setTheme, systemTheme } = useTheme();

  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState(fullName);
  const [nameDraft, setNameDraft] = useState(fullName);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [emailNotifications, setEmailNotifications] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(false);

  const handleToggleEditing = () => {
    if (editing) {
      // Cancelling reverts the draft to the saved name.
      setNameDraft(displayName);
      setSaveError(null);
    }
    setEditing((prev) => !prev);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (!trimmed) {
      setSaveError('Please enter your full name.');
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const [firstName = '', ...rest] = trimmed.split(/\s+/);
      const res = await fetch('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName: rest.join(' ') }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Failed to update profile');
      }
      setDisplayName(trimmed);
      setEditing(false);
      setSaved(true);
      toast.success('Profile updated successfully');
      await clerkUser?.reload().catch(() => {});
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update profile';
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.push('/sign-in');
    } catch {
      setSigningOut(false);
      toast.error('Failed to sign out. Please try again.');
    }
  };

  const handleThemeChange = (next: 'light' | 'dark' | 'system') => {
    setTheme(next);
    void fetch('/api/users/me/theme', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme: next }),
    }).catch(() => {
      // Theme still applies locally; the stored preference is best-effort.
    });
  };

  const currentTheme = theme === 'system' ? systemTheme : theme;

  const twoFactorPill = twoFactorEnabled ? (
    <span className="bg-success-bg text-emerald-800 dark:text-success px-2.5 py-1 rounded-full text-xs font-medium">
      Enabled
    </span>
  ) : (
    <span className="bg-muted text-muted-foreground px-2.5 py-1 rounded-full text-xs font-medium">
      Disabled
    </span>
  );

  const securityRows = (
    <div className="divide-y divide-border">
      <div className="flex items-center justify-between gap-4 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <Shield className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">Two-Factor Authentication</p>
        </div>
        {twoFactorPill}
      </div>
      <div className="flex items-center justify-between gap-4 py-4">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground mb-1">Authentication Provider</p>
          <p className="text-sm font-medium text-foreground">Clerk Authentication</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-bg px-2.5 py-1 text-xs font-medium text-emerald-800 dark:text-success">
          <CheckCircle2 className="size-3.5" aria-hidden="true" />
          Synced
        </span>
      </div>
    </div>
  );

  return (
    <div className="bg-background p-6 lg:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Profile Header Card */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            {imageUrl ? (
              <Image
                src={imageUrl}
                alt={displayName}
                width={64}
                height={64}
                className="size-16 shrink-0 rounded-full object-cover outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary-light text-base font-semibold text-primary"
              >
                {getInitials(displayName) || 'U'}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="truncate text-xl font-semibold text-foreground">{displayName}</h1>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-light text-primary border border-border">
                  {roleLabel}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleEditing}
            aria-pressed={editing}
            className="bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-medium px-4 py-2.5 rounded-lg inline-flex shrink-0 items-center justify-center gap-2 transition-colors"
          >
            <SquarePen className="size-4" aria-hidden="true" />
            Edit Profile
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Profile sections"
          className="flex items-center gap-6 overflow-x-auto border-b border-border hide-scrollbar"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`profile-tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`profile-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={
                  isActive
                    ? 'pb-3 text-sm font-medium text-primary border-b-2 border-primary whitespace-nowrap'
                    : 'pb-3 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap'
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Personal Info Tab */}
        {activeTab === 'personal' && (
          <div
            role="tabpanel"
            id="profile-panel-personal"
            aria-labelledby="profile-tab-personal"
            className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start"
          >
            {/* Left Card — Personal Information */}
            <section className="bg-card border border-border rounded-2xl p-6 shadow-xs">
              <h2 className="text-base font-semibold text-foreground mb-5">Personal Information</h2>
              <form onSubmit={handleSave} noValidate>
                <div className="space-y-4">
                  <div>
                    <label htmlFor="profile-full-name" className={labelClassName}>
                      Full Name
                    </label>
                    <input
                      id="profile-full-name"
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      disabled={!editing}
                      placeholder="Your full name"
                      className={inputClassName}
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-email" className={labelClassName}>
                      Email Address
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      value={email}
                      disabled
                      className={inputClassName}
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-role" className={labelClassName}>
                      Role
                    </label>
                    <input id="profile-role" type="text" value={roleLabel} disabled className={inputClassName} />
                  </div>
                  <div>
                    <label htmlFor="profile-institution" className={labelClassName}>
                      Institution
                    </label>
                    <input
                      id="profile-institution"
                      type="text"
                      value={institutionName}
                      disabled
                      className={inputClassName}
                    />
                  </div>
                </div>

                {saveError ? (
                  <p role="alert" className="mt-4 text-sm text-destructive">
                    {saveError}
                  </p>
                ) : null}
                {saved && !saveError ? (
                  <p className="mt-4 flex items-center gap-1.5 text-sm text-emerald-700 dark:text-success">
                    <Check className="size-4" aria-hidden="true" />
                    Changes saved
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={!editing || saving}
                  className="w-full bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-medium py-2.5 rounded-lg transition-colors mt-6 disabled:cursor-not-allowed disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  {saving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      Saving...
                    </>
                  ) : (
                    'Save Changes'
                  )}
                </button>
              </form>
            </section>

            {/* Right Card — Account & Security */}
            <section className="bg-card border border-border rounded-2xl p-6 shadow-xs flex flex-col justify-between">
              <div>
                <h2 className="text-base font-semibold text-foreground mb-4">Account &amp; Security</h2>
                {securityRows}

                <div className="py-4">
                  <p className="text-xs text-muted-foreground mb-2">Active Devices</p>
                  {sessions.length > 0 ? (
                    <ul className="space-y-2.5">
                      {sessions.map((session) => (
                        <li key={session.id} className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {session.deviceLabel}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">{session.locationLabel}</p>
                          </div>
                          {session.isCurrent ? (
                            <span className="text-xs font-medium text-emerald-700 dark:text-success inline-flex shrink-0 items-center gap-1.5 pt-0.5">
                              <span className="size-2 rounded-full bg-success" aria-hidden="true" />
                              Current session
                            </span>
                          ) : (
                            <span className="shrink-0 pt-0.5 text-xs text-muted-foreground tabular-nums">
                              {new Date(session.lastActiveAt).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">No active session details available.</p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="w-full bg-card hover:bg-destructive/10 text-destructive border border-border hover:border-destructive/30 text-sm font-medium py-2.5 rounded-lg transition-colors mt-6 disabled:cursor-not-allowed disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                {signingOut ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Signing out...
                  </>
                ) : (
                  'Sign Out'
                )}
              </button>
            </section>
          </div>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <div
            role="tabpanel"
            id="profile-panel-security"
            aria-labelledby="profile-tab-security"
            className="bg-card border border-border rounded-2xl p-6 shadow-xs"
          >
            <h2 className="text-base font-semibold text-foreground mb-4">Security</h2>
            {securityRows}
            <p className="pt-4 text-sm text-muted-foreground">
              Your password and sign-in security are managed securely by Clerk. Use the account
              menu in the header to update your password or two-factor authentication.
            </p>
          </div>
        )}

        {/* Notifications Tab */}
        {activeTab === 'notifications' && (
          <div
            role="tabpanel"
            id="profile-panel-notifications"
            aria-labelledby="profile-tab-notifications"
            className="max-w-xl bg-card border border-border rounded-2xl p-6 shadow-xs"
          >
            <h2 className="text-base font-semibold text-foreground mb-5">Notifications</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">Email Notifications</p>
                  <p className="text-xs text-muted-foreground">Receive email updates about announcements</p>
                </div>
                <ToggleSwitch
                  label="Email notifications"
                  checked={emailNotifications}
                  onChange={setEmailNotifications}
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">Push Notifications</p>
                  <p className="text-xs text-muted-foreground">Receive push notifications in browser</p>
                </div>
                <ToggleSwitch
                  label="Push notifications"
                  checked={pushNotifications}
                  onChange={setPushNotifications}
                />
              </div>
            </div>
            <p className="mt-5 text-xs text-muted-foreground">Preferences apply to this session.</p>
          </div>
        )}

        {/* Preferences Tab */}
        {activeTab === 'preferences' && (
          <div
            role="tabpanel"
            id="profile-panel-preferences"
            aria-labelledby="profile-tab-preferences"
            className="max-w-xl bg-card border border-border rounded-2xl p-6 shadow-xs"
          >
            <h2 className="text-base font-semibold text-foreground mb-5">Preferences</h2>
            <p className="text-xs font-medium text-muted-foreground mb-2">Appearance</p>
            <div className="grid grid-cols-3 gap-3" role="radiogroup" aria-label="Theme">
              {(
                [
                  { value: 'light', label: 'Light', Icon: Sun },
                  { value: 'dark', label: 'Dark', Icon: Moon },
                  { value: 'system', label: 'System', Icon: Monitor },
                ] as const
              ).map(({ value, label, Icon }) => {
                const isSelected = theme === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => handleThemeChange(value)}
                    className={cn(
                      'flex flex-col items-center gap-2 rounded-xl border px-3 py-4 text-sm font-medium transition-colors',
                      isSelected
                        ? 'border-primary bg-primary-light text-primary'
                        : 'border-border bg-card text-muted-foreground hover:border-control-border hover:text-foreground',
                    )}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                    {label}
                  </button>
                );
              })}
            </div>
            {theme ? (
              <p className="mt-4 text-xs text-muted-foreground">
                Current: {theme === 'system' ? `${currentTheme === 'dark' ? 'Dark' : 'Light'} (System)` : labelizeTheme(theme)}
              </p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function labelizeTheme(theme: string): string {
  return theme.charAt(0).toUpperCase() + theme.slice(1);
}
