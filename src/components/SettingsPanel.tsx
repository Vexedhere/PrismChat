import { useState } from 'react';
import { LogOut, Moon, Shield, Sun, Check } from 'lucide-react';
import type { UserPrivate, UserPublic } from '../types/prism';
import { sanitizeHandle } from '../lib/mediaUtils';
import { Avatar } from './Avatar';

interface SettingsPanelProps {
  userPublic: UserPublic | null;
  userPrivate: UserPrivate | null;
  themeMode: 'dark' | 'light';
  onToggleTheme: () => void;
  onUpdateProfile: (payload: {
    displayName: string;
    handle: string;
    bio: string;
    statusText: string;
  }) => Promise<void>;
  onUpdatePrivacy: (payload: {
    readReceiptsEnabled: boolean;
    lastSeenVisible: boolean;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsPanel({
  userPublic,
  userPrivate,
  themeMode,
  onToggleTheme,
  onUpdateProfile,
  onUpdatePrivacy,
  onSignOut,
}: SettingsPanelProps) {
  const [displayName, setDisplayName] = useState(userPublic?.displayName ?? '');
  const [handle, setHandle] = useState(userPublic?.handle ?? '');
  const [bio, setBio] = useState(userPublic?.bio ?? '');
  const [statusText, setStatusText] = useState(userPublic?.statusText ?? 'Available on Prism');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateProfile({
        displayName: displayName.trim() || 'Prism User',
        handle: sanitizeHandle(handle),
        bio: bio.trim(),
        statusText: statusText.trim(),
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-zinc-50 dark:bg-[#09090B] p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Profile &amp; Privacy</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Manage your Prism identity, read receipts, and workspace appearance.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm font-medium text-red-500 hover:bg-red-500/10"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>

        {/* Profile Form */}
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 space-y-5"
        >
          <div className="flex items-center gap-4">
            <Avatar
              src={userPublic?.avatarUrl}
              name={userPublic?.displayName ?? 'Prism User'}
              size="lg"
              isOnline
            />
            <div>
              <p className="text-base font-semibold">{userPublic?.displayName}</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {userPrivate?.email || 'Verified Google Account'}
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-500">Display Name</label>
              <input
                type="text"
                required
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-500">Handle</label>
              <input
                type="text"
                required
                maxLength={32}
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-500">WhatsApp-style About Status</label>
            <input
              type="text"
              maxLength={120}
              value={statusText}
              onChange={(e) => setStatusText(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-500">Bio</label>
            <textarea
              rows={2}
              maxLength={200}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell friends what you create..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3">
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-500">
                <Check className="w-4 h-4" />
                <span>Saved</span>
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>

        {/* Privacy & Appearance */}
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Shield className="w-4 h-4 text-indigo-500" />
            <span>Privacy &amp; Appearance</span>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-zinc-200 dark:border-zinc-800">
            <div>
              <p className="text-sm font-medium">Color Theme</p>
              <p className="text-xs text-zinc-500">Switch between Obsidian Dark and Daylight Light</p>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              {themeMode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{themeMode === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
          </div>

          <label className="flex items-center justify-between py-2 border-b border-zinc-200 dark:border-zinc-800 cursor-pointer">
            <div>
              <p className="text-sm font-medium">Read Receipts</p>
              <p className="text-xs text-zinc-500">Show double-check indicators when messages are seen</p>
            </div>
            <input
              type="checkbox"
              checked={userPrivate?.readReceiptsEnabled ?? true}
              onChange={(e) =>
                void onUpdatePrivacy({
                  readReceiptsEnabled: e.target.checked,
                  lastSeenVisible: userPrivate?.lastSeenVisible ?? true,
                })
              }
              className="w-4 h-4 accent-indigo-600"
            />
          </label>

          <label className="flex items-center justify-between py-2 cursor-pointer">
            <div>
              <p className="text-sm font-medium">Live Online Presence</p>
              <p className="text-xs text-zinc-500">Allow contacts to see when you are actively online</p>
            </div>
            <input
              type="checkbox"
              checked={userPrivate?.lastSeenVisible ?? true}
              onChange={(e) =>
                void onUpdatePrivacy({
                  readReceiptsEnabled: userPrivate?.readReceiptsEnabled ?? true,
                  lastSeenVisible: e.target.checked,
                })
              }
              className="w-4 h-4 accent-indigo-600"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
