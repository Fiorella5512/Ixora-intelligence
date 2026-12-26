import { useEffect, useState } from 'react';
import { SignIn, SignOut } from '@phosphor-icons/react';
import type { User } from 'firebase/auth';
import type { ModuleKey, NotificationPrefs, ProviderStatus, UserPreferences } from '../types';
import { INTEREST_SUGGESTIONS, MODULE_LABELS } from '../data/referenceData';

export function SettingsView({
  user,
  preferences,
  notificationPrefs,
  onSaveNotificationPrefs,
  onOpenOnboarding,
  onSavePreferences,
  onSignIn,
  onSignOut,
}: {
  user: User | null;
  preferences: UserPreferences;
  notificationPrefs: NotificationPrefs;
  onSaveNotificationPrefs: (next: NotificationPrefs) => void;
  onOpenOnboarding: () => void;
  onSavePreferences: (prefs: UserPreferences) => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  const [draft, setDraft] = useState<UserPreferences>(preferences);
  const [customInterest, setCustomInterest] = useState('');
  const [customJurisdiction, setCustomJurisdiction] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [providers, setProviders] = useState<ProviderStatus[]>([]);

  useEffect(() => {
    setDraft(preferences);
  }, [preferences]);

  useEffect(() => {
    fetch('/api/providers')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json && Array.isArray(json.providers)) {
          setProviders(json.providers as ProviderStatus[]);
        }
      })
      .catch(() => {});
  }, []);

  function toggleInterest(tag: string) {
    setDraft((prev) => ({
      ...prev,
      interests: prev.interests.includes(tag)
        ? prev.interests.filter((i) => i !== tag)
        : [...prev.interests, tag],
    }));
  }

  function addCustomInterest() {
    const val = customInterest.trim();
    if (!val || draft.interests.includes(val)) return;
    setDraft((prev) => ({ ...prev, interests: [...prev.interests, val] }));
    setCustomInterest('');
  }

  function addJurisdiction() {
    const val = customJurisdiction.trim();
    if (!val || draft.jurisdictions.includes(val)) return;
    setDraft((prev) => ({ ...prev, jurisdictions: [...prev.jurisdictions, val] }));
    setCustomJurisdiction('');
  }

  function togglePriority(key: ModuleKey) {
    setDraft((prev) => ({
      ...prev,
      priorityModules: prev.priorityModules.includes(key)
        ? prev.priorityModules.filter((k) => k !== key)
        : [...prev.priorityModules, key],
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus('');
    try {
      await onSavePreferences(draft);
      setStatus(user ? 'Saved to your account.' : 'Saved locally. Sign in with Google to sync across devices.');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#0D1B2A]">
          Settings
        </h1>
        <p className="mt-2.5 text-[#475569] leading-relaxed">
          Configure your intelligence interests, jurisdictions, writing voice, and profile context. Everything here directly informs FIO, Fit Analysis, Legal Intelligence, and Content Studio.
        </p>
      </div>

      {/* Account Sync Band */}
      <div className="bg-[#0D1B2A] text-[#FAF8F3] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-medium text-[#FAF8F3]">
            {user ? `Signed in as ${user.displayName || user.email}` : 'Cloud workspace sync'}
          </h2>
          <p className="text-sm text-[#B5C1CF] mt-1">
            {user
              ? 'Your saved insights, tracked applications, drafts, and settings persist securely in Firebase.'
              : 'Currently saving changes in this browser session. Sign in with Google to persist across devices.'}
          </p>
        </div>
        {user ? (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] bg-[#FAF8F3] text-[#0D1B2A] text-sm font-medium hover:bg-[#F3EDE0] shrink-0 whitespace-nowrap"
          >
            <SignOut className="w-4 h-4" weight="regular" aria-hidden="true" />
            Sign out
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] bg-[#FAF8F3] text-[#0D1B2A] text-sm font-medium hover:bg-[#F3EDE0] shrink-0 whitespace-nowrap"
          >
            <SignIn className="w-4 h-4 text-[#7D5E21]" weight="regular" aria-hidden="true" />
            Sign in with Google
          </button>
        )}
      </div>

      <form onSubmit={handleSave} className="bg-white p-6 sm:p-8 border border-[#E5E7EB] space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="pref-name" className="block text-sm font-medium text-[#0D1B2A]">
              Display name
            </label>
            <input
              id="pref-name"
              type="text"
              value={draft.displayName}
              onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
              className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="pref-role" className="block text-sm font-medium text-[#0D1B2A]">
              Primary focus / role
            </label>
            <input
              id="pref-role"
              type="text"
              value={draft.role}
              onChange={(e) => setDraft({ ...draft, role: e.target.value })}
              className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pref-bio" className="block text-sm font-medium text-[#0D1B2A]">
            Background summary (used in Opportunity Fit Analysis)
          </label>
          <textarea
            id="pref-bio"
            rows={4}
            value={draft.bioSummary}
            onChange={(e) => setDraft({ ...draft, bioSummary: e.target.value })}
            placeholder="Describe your education, skills, work history, or business background."
            className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm resize-y"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pref-voice" className="block text-sm font-medium text-[#0D1B2A]">
            Writing voice sample (used in Content Studio)
          </label>
          <textarea
            id="pref-voice"
            rows={3}
            value={draft.voiceSample}
            onChange={(e) => setDraft({ ...draft, voiceSample: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm resize-y"
          />
        </div>

        <div className="space-y-3">
          <span className="block text-sm font-medium text-[#0D1B2A]">
            Intelligence interests
          </span>
          <div className="flex flex-wrap gap-2">
            {Array.from(new Set([...INTEREST_SUGGESTIONS, ...draft.interests])).map((tag) => {
              const active = draft.interests.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleInterest(tag)}
                  className={`px-3.5 py-2 min-h-[44px] text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#0D1B2A] text-[#FAF8F3]'
                      : 'bg-[#FAF8F3] text-[#475569] border border-[#D5D9DF] hover:text-[#0D1B2A]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={customInterest}
              onChange={(e) => setCustomInterest(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomInterest();
                }
              }}
              placeholder="Add custom interest"
              className="flex-1 min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
            />
            <button
              type="button"
              onClick={addCustomInterest}
              className="px-4 min-h-[44px] bg-[#F0F2F5] text-sm font-medium text-[#0D1B2A]"
            >
              Add
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <span className="block text-sm font-medium text-[#0D1B2A]">
            Priority jurisdictions
          </span>
          <div className="flex flex-wrap gap-2">
            {draft.jurisdictions.map((j) => (
              <button
                key={j}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    jurisdictions: prev.jurisdictions.filter((x) => x !== j),
                  }))
                }
                className="px-3.5 py-2 min-h-[44px] bg-[#F3EDE0] text-[#0D1B2A] text-xs font-medium"
                title="Click to remove"
              >
                {j} ×
              </button>
            ))}
          </div>
          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={customJurisdiction}
              onChange={(e) => setCustomJurisdiction(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addJurisdiction();
                }
              }}
              placeholder="Add country or region"
              className="flex-1 min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
            />
            <button
              type="button"
              onClick={addJurisdiction}
              className="px-4 min-h-[44px] bg-[#F0F2F5] text-sm font-medium text-[#0D1B2A]"
            >
              Add
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <span className="block text-sm font-medium text-[#0D1B2A]">
            Priority intelligence modules
          </span>
          <div className="flex flex-wrap gap-2">
            {(['business', 'legal', 'opportunity', 'social', 'research', 'content'] as ModuleKey[]).map((key) => {
              const active = draft.priorityModules.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => togglePriority(key)}
                  className={`px-3.5 py-2 min-h-[44px] text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#0D1B2A] text-[#FAF8F3]'
                      : 'bg-[#FAF8F3] text-[#475569] border border-[#D5D9DF]'
                  }`}
                >
                  {MODULE_LABELS[key]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-6 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42] disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save preferences'}
          </button>
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="px-4 min-h-[44px] bg-[#F0F2F5] text-[#0D1B2A] text-sm font-medium hover:bg-[#E5E7EB]"
          >
            Run guided onboarding
          </button>
          {status && <p className="text-sm text-[#475569]">{status}</p>}
        </div>
      </form>

      {/* Notification Preferences */}
      <section className="bg-white p-6 sm:p-8 border border-[#E5E7EB] space-y-4">
        <h2 className="font-display text-lg font-medium text-[#0D1B2A]">
          Notification preferences
        </h2>
        <div className="space-y-3 text-sm text-[#111827]">
          {[
            { key: 'opportunityDeadlines' as const, label: 'Tracked opportunity deadline reminders' },
            { key: 'researchBriefings' as const, label: 'Briefing and profile completion reminders' },
            { key: 'regulatoryUpdates' as const, label: 'Saved library feedback prompts' },
          ].map((item) => (
            <label key={item.key} className="flex items-center gap-3 min-h-[40px]">
              <input
                type="checkbox"
                checked={notificationPrefs[item.key]}
                onChange={(e) =>
                  onSaveNotificationPrefs({
                    ...notificationPrefs,
                    [item.key]: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-[#0D1B2A]"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </section>

      {/* Connected Replaceable Data Providers */}
      <section className="bg-white p-6 sm:p-8 border border-[#E5E7EB] space-y-4">
        <div>
          <h2 className="font-display text-lg font-medium text-[#0D1B2A]">
            Connected intelligence providers
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            External providers are decoupled behind server-side service adapters so IXORA never depends on a single source.
          </p>
        </div>
        <div className="divide-y divide-[#E5E7EB]">
          {providers.map((p) => (
            <div key={p.id} className="py-3.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-[#0D1B2A]">{p.name}</p>
                <p className="text-xs text-[#475569] mt-0.5">{p.role}</p>
                <p className="text-xs text-[#475569] mt-1">{p.note}</p>
              </div>
              <span
                className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                  p.configured ? 'text-[#0E5A47]' : 'text-[#7D5E21]'
                }`}
              >
                {p.configured ? 'Configured' : 'Not configured'}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
