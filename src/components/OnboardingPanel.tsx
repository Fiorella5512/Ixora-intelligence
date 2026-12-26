import { useState } from 'react';
import { ArrowRight, X } from '@phosphor-icons/react';
import type { ModuleKey, UserPreferences } from '../types';
import { INTEREST_SUGGESTIONS, MODULE_LABELS } from '../data/referenceData';
import { IxoraBrand } from './IxoraBrand';

export function OnboardingPanel({
  preferences,
  onComplete,
  onDismiss,
}: {
  preferences: UserPreferences;
  onComplete: (next: UserPreferences) => void;
  onDismiss: () => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [displayName, setDisplayName] = useState(preferences.displayName);
  const [role, setRole] = useState(preferences.role);
  const [interests, setInterests] = useState<string[]>(preferences.interests);
  const [jurisdictions, setJurisdictions] = useState<string[]>(preferences.jurisdictions);
  const [priorityModules, setPriorityModules] = useState<ModuleKey[]>(preferences.priorityModules);
  const [jurInput, setJurInput] = useState('');

  function toggleInterest(tag: string) {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]
    );
  }

  function toggleModule(mod: ModuleKey) {
    setPriorityModules((prev) =>
      prev.includes(mod) ? prev.filter((x) => x !== mod) : [...prev, mod]
    );
  }

  function addJurisdiction() {
    const val = jurInput.trim();
    if (!val || jurisdictions.includes(val)) return;
    setJurisdictions((prev) => [...prev, val]);
    setJurInput('');
  }

  return (
    <div className="bg-white border border-[#E5E7EB] p-6 sm:p-8 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <IxoraBrand tone="dark" />
          <h2 className="font-display text-2xl font-medium text-[#0D1B2A]">
            {step === 1 && 'Personalise your workspace'}
            {step === 2 && 'Choose your research interests'}
            {step === 3 && 'Select your priority modules'}
          </h2>
          <p className="text-sm text-[#475569] tabular-nums">
            Step {step} of 3 — tunes briefings, FIO context, and searches.
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Skip setup"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#475569] hover:text-[#0D1B2A]"
        >
          <X className="w-5 h-5" weight="regular" />
        </button>
      </div>

      {step === 1 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="ob-name" className="block text-sm font-medium text-[#0D1B2A]">
              How should IXORA address you?
            </label>
            <input
              id="ob-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ob-role" className="block text-sm font-medium text-[#0D1B2A]">
              Primary focus or role
            </label>
            <input
              id="ob-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g., Founder, policy analyst, graduate, counsel"
              className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
            />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {INTEREST_SUGGESTIONS.map((tag) => {
              const active = interests.includes(tag);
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
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#0D1B2A]">
              Priority jurisdictions
            </p>
            <div className="flex flex-wrap gap-2">
              {jurisdictions.map((j) => (
                <button
                  key={j}
                  type="button"
                  onClick={() => setJurisdictions((prev) => prev.filter((x) => x !== j))}
                  className="px-3 py-1.5 min-h-[40px] bg-[#F3EDE0] text-xs font-medium text-[#0D1B2A]"
                >
                  {j} ×
                </button>
              ))}
            </div>
            <div className="flex gap-2 max-w-sm">
              <input
                type="text"
                value={jurInput}
                onChange={(e) => setJurInput(e.target.value)}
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
        </div>
      )}

      {step === 3 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(['business', 'legal', 'opportunity', 'social', 'research', 'content'] as ModuleKey[]).map(
            (key) => {
              const active = priorityModules.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleModule(key)}
                  className={`p-4 text-left text-sm font-medium transition-colors min-h-[44px] ${
                    active
                      ? 'bg-[#0D1B2A] text-[#FAF8F3]'
                      : 'bg-[#FAF8F3] text-[#0D1B2A] border border-[#D5D9DF]'
                  }`}
                >
                  {MODULE_LABELS[key]}
                </button>
              );
            }
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={() => (step === 1 ? onDismiss() : setStep((step - 1) as 1 | 2))}
          className="px-4 min-h-[44px] text-sm text-[#475569] hover:text-[#0D1B2A]"
        >
          {step === 1 ? 'Skip for now' : 'Back'}
        </button>
        {step < 3 ? (
          <button
            type="button"
            onClick={() => setStep((step + 1) as 2 | 3)}
            className="group inline-flex items-center gap-2 px-5 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42]"
          >
            Continue
            <ArrowRight className="w-4 h-4 text-[#D4B06A] ixora-btn-arrow" weight="regular" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() =>
              onComplete({
                ...preferences,
                displayName: displayName.trim() || 'Researcher',
                role: role.trim() || 'Cross-domain analyst',
                interests,
                jurisdictions,
                priorityModules,
              })
            }
            className="px-6 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42]"
          >
            Save & finish setup
          </button>
        )}
      </div>
    </div>
  );
}
