import { useState } from 'react';
import { ArrowRight, CircleNotch, ChatText, MagnifyingGlass } from '@phosphor-icons/react';
import type {
  CrossDomainBrief,
  NavSection,
  OpportunityRecord,
  SavedInsight,
  UserPreferences,
} from '../types';
import { MODULE_LABELS } from '../data/referenceData';
import { readApiJson } from '../utils/api';
import { CrossDomainGraph } from './CrossDomainGraph';

export function OverviewView({
  preferences,
  activeBrief,
  onBriefUpdate,
  onNavigate,
  onAskFio,
  onSaveBrief,
  savedInsights,
  trackedOpportunities,
  recentTopics,
}: {
  preferences: UserPreferences;
  activeBrief: CrossDomainBrief;
  onBriefUpdate: (brief: CrossDomainBrief) => void;
  onNavigate: (section: NavSection) => void;
  onAskFio: (context: string, prompt: string) => void;
  onSaveBrief: (brief: CrossDomainBrief) => void;
  savedInsights: SavedInsight[];
  trackedOpportunities: OpportunityRecord[];
  recentTopics: string[];
}) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function runCrossDomainResearch(e: React.FormEvent) {
    e.preventDefault();
    const topic = query.trim();
    if (topic.length < 2) {
      setError('Enter a company, deal, law, trend, or topic to map.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/ixora/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          interests: preferences.interests,
          jurisdictions: preferences.jurisdictions,
        }),
      });
      const json = await readApiJson<CrossDomainBrief>(
        res,
        'Research request failed.'
      );
      onBriefUpdate(json);
      setQuery('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to retrieve intelligence.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-14">
      {/* Crisp 2-line hero headline + search bar + calm dark focus panel */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-8 space-y-5">
          <h1 className="font-display text-3xl sm:text-[44px] font-medium text-[#0D1B2A] leading-[1.12]">
            Welcome back, {preferences.displayName}.
            <br />
            Every signal, <span className="ixora-ink-slab">connected</span>.
          </h1>
          <p className="text-base text-[#475569] max-w-xl leading-relaxed">
            Research a company, law, market shift, or career path across connected domains with cited public sources.
          </p>

          <form
            onSubmit={runCrossDomainResearch}
            className="flex flex-col sm:flex-row gap-3 pt-1 max-w-2xl"
          >
            <div className="relative flex-1">
              <MagnifyingGlass
                className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                weight="regular"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Map a corporate acquisition, regulation, or industry shift..."
                aria-label="Cross-domain research topic"
                className="w-full min-h-[48px] pl-10 pr-4 bg-white border border-[#D5D9DF] text-[#111827] text-sm placeholder:text-[#475569]/75 focus:border-[#0D1B2A]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="group px-6 min-h-[48px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <CircleNotch className="w-4 h-4 animate-spin" weight="regular" aria-hidden="true" />
                  Mapping...
                </>
              ) : (
                <>
                  Map topic
                  <ArrowRight className="w-4 h-4 text-[#D4B06A] ixora-btn-arrow" weight="regular" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
          {error && (
            <p role="alert" className="text-sm text-[#9B1C2C]">
              {error}
            </p>
          )}
        </div>

        {/* Calm Focus Panel */}
        <aside className="lg:col-span-4 bg-[#0D1B2A] text-[#FAF8F3] p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-medium text-[#FAF8F3]">
              Your intelligence focus
            </h2>
            <p className="text-sm text-[#B5C1CF] mt-1 leading-relaxed">
              Briefings prioritize your chosen topics and jurisdictions.
            </p>
          </div>
          <div className="space-y-3 text-sm">
            <div>
              <p className="text-xs text-[#D4B06A]">Interests</p>
              <p className="text-[#FAF8F3] mt-0.5">
                {preferences.interests.length > 0
                  ? preferences.interests.join(', ')
                  : 'None selected yet.'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#D4B06A]">Jurisdictions</p>
              <p className="text-[#FAF8F3] mt-0.5">
                {preferences.jurisdictions.length > 0
                  ? preferences.jurisdictions.join(', ')
                  : 'Global'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() =>
                onAskFio(
                  `User interests: ${preferences.interests.join(', ')}. Jurisdictions: ${preferences.jurisdictions.join(', ')}. Tracked applications: ${trackedOpportunities.length}. Saved insights: ${savedInsights.length}.`,
                  `Prepare a concise personalised intelligence briefing covering current public developments in ${preferences.interests.slice(0, 3).join(', ') || 'global business and law'}.`
                )
              }
              className="group inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#FAF8F3] text-[#0D1B2A] text-sm font-medium hover:bg-[#F3EDE0] transition-colors"
            >
              <ChatText className="w-4 h-4 text-[#7D5E21]" weight="regular" aria-hidden="true" />
              Brief me with FIO
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="px-2 py-2.5 min-h-[44px] text-sm text-[#D4B06A] hover:text-[#FAF8F3] underline underline-offset-4 transition-colors"
            >
              Edit focus
            </button>
          </div>
        </aside>
      </section>

      {/* Unboxed 5-stage horizontal ledger (breaks the 5-card-row AI slop pattern) */}
      <section aria-label="IXORA five-stage workflow" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 py-6 border-y border-[#E5E7EB]">
        {[
          { stage: 'Discover', desc: 'Surface live developments and source-linked opportunities.' },
          { stage: 'Understand', desc: 'Plain-language summaries separated from speculation.' },
          { stage: 'Connect', desc: 'Link companies, laws, industries, and roles together.' },
          { stage: 'Act', desc: 'Draft posts, test fit, prepare applications, and track.' },
          { stage: 'Improve', desc: 'Save insights and rate relevance over time.' },
        ].map((item) => (
          <div key={item.stage} className="space-y-1">
            <h3 className="font-display text-base font-medium text-[#0D1B2A]">
              {item.stage}
            </h3>
            <p className="text-sm text-[#475569] leading-relaxed">
              {item.desc}
            </p>
          </div>
        ))}
      </section>

      {/* Interactive Cross-Domain Research Map */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-medium text-[#0D1B2A]">
            Cross-domain research map
          </h2>
          <span className="text-sm text-[#475569]">
            One topic across business, law, careers, and discourse
          </span>
        </div>
        <CrossDomainGraph
          brief={activeBrief}
          onAskFio={onAskFio}
          onSaveBrief={onSaveBrief}
        />
      </section>

      {/* Calm Intelligence Workspaces index (ledger rows, not 4 identical cards) */}
      <section className="space-y-2">
        <h2 className="font-display text-2xl font-medium text-[#0D1B2A] mb-4">
          Intelligence workspaces
        </h2>
        <div className="divide-y divide-[#D5D9DF] border-t border-[#D5D9DF]">
          {[
            {
              key: 'social' as NavSection,
              title: 'Social Intelligence',
              body: 'Public conversation trends, vocabulary extraction, and LinkedIn review from text you supply.',
            },
            {
              key: 'opportunity' as NavSection,
              title: 'Opportunity Intelligence',
              body: 'Source-linked jobs, fellowships, and scholarships with Fit Analysis, application kit, and tracker.',
            },
            {
              key: 'business' as NavSection,
              title: 'Business Intelligence',
              body: 'Company profiles, M&A developments, peers, and an educational Equity Learning curriculum.',
            },
            {
              key: 'legal' as NavSection,
              title: 'Legal Intelligence',
              body: 'Jurisdiction-specific updates identifying authority, date, and source—distinct from legal advice.',
            },
          ].map((mod) => (
            <button
              key={mod.key}
              type="button"
              onClick={() => onNavigate(mod.key)}
              className="group w-full py-5 text-left grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-baseline hover:bg-[#F0F2F5]/60 px-2 -mx-2 transition-colors"
            >
              <span className="md:col-span-4 font-display text-xl font-medium text-[#0D1B2A]">
                {mod.title}
              </span>
              <span className="md:col-span-7 text-sm text-[#475569] leading-relaxed">
                {mod.body}
              </span>
              <span className="md:col-span-1 flex md:justify-end">
                <ArrowRight
                  className="w-4 h-4 text-[#7D5E21] ixora-btn-arrow"
                  weight="regular"
                  aria-hidden="true"
                />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Personal Workspace Snapshot (unboxed calm columns) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-10 pt-2">
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-medium text-[#0D1B2A]">
              Tracked opportunities
            </h3>
            <span className="text-sm text-[#475569] tabular-nums">
              {trackedOpportunities.length}
            </span>
          </div>
          {trackedOpportunities.length === 0 ? (
            <p className="text-sm text-[#475569] leading-relaxed">
              No applications tracked yet. Search verified openings or log one manually.
            </p>
          ) : (
            <ul className="divide-y divide-[#E5E7EB]">
              {trackedOpportunities.slice(0, 3).map((opp, i) => (
                <li key={opp.id ?? i} className="py-2.5">
                  <p className="text-sm font-medium text-[#0D1B2A]">{opp.title}</p>
                  <p className="text-xs text-[#475569] mt-0.5 tabular-nums">
                    {opp.organisation} · {opp.stage} · Due {opp.deadline}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => onNavigate('opportunity')}
            className="group text-sm font-medium text-[#7D5E21] hover:text-[#0D1B2A] inline-flex items-center gap-1 min-h-[44px]"
          >
            Go to tracker <ArrowRight className="w-4 h-4 ixora-btn-arrow" weight="regular" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-medium text-[#0D1B2A]">
              Saved intelligence
            </h3>
            <span className="text-sm text-[#475569] tabular-nums">
              {savedInsights.length}
            </span>
          </div>
          {savedInsights.length === 0 ? (
            <p className="text-sm text-[#475569] leading-relaxed">
              Save briefs, legal notes, or FIO replies to build a reusable research library.
            </p>
          ) : (
            <ul className="divide-y divide-[#E5E7EB]">
              {savedInsights.slice(0, 3).map((ins, i) => (
                <li key={ins.id ?? i} className="py-2.5">
                  <p className="text-sm font-medium text-[#0D1B2A]">{ins.title}</p>
                  <p className="text-xs text-[#475569] mt-0.5">
                    {MODULE_LABELS[ins.module]}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => onNavigate('saved')}
            className="group text-sm font-medium text-[#7D5E21] hover:text-[#0D1B2A] inline-flex items-center gap-1 min-h-[44px]"
          >
            Open library <ArrowRight className="w-4 h-4 ixora-btn-arrow" weight="regular" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3">
          <h3 className="font-display text-lg font-medium text-[#0D1B2A]">
            Recently viewed
          </h3>
          {recentTopics.length === 0 ? (
            <p className="text-sm text-[#475569] leading-relaxed">
              Topics you map across domains will appear here for recall.
            </p>
          ) : (
            <ul className="divide-y divide-[#E5E7EB]">
              {recentTopics.slice(0, 4).map((t) => (
                <li key={t}>
                  <button
                    type="button"
                    onClick={() =>
                      onAskFio(
                        `Recently researched topic: ${t}`,
                        `Summarise the key connections, verified public developments, and unanswered questions around "${t}".`
                      )
                    }
                    className="w-full text-left py-2.5 text-sm text-[#0D1B2A] hover:text-[#7D5E21] transition-colors min-h-[44px]"
                  >
                    {t}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            className="group text-sm font-medium text-[#7D5E21] hover:text-[#0D1B2A] inline-flex items-center gap-1 min-h-[44px]"
          >
            Open FIO <ArrowRight className="w-4 h-4 ixora-btn-arrow" weight="regular" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
