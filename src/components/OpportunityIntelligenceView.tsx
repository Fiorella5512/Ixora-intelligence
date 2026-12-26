import { useEffect, useState } from 'react';
import { ArrowUpRight, CircleNotch, Plus, Trash } from '@phosphor-icons/react';
import type {
  ApplicationKitResult,
  ApplicationStage,
  OpportunityCategory,
  OpportunityFitResult,
  OpportunityRecord,
  UserPreferences,
  WorkMode,
} from '../types';
import { OPPORTUNITY_CATEGORIES } from '../data/referenceData';
import { readApiJson } from '../utils/api';
import { SourceList } from './SourceList';

type OppTab = 'discover' | 'fit' | 'kit' | 'tracker';

const STAGES: ApplicationStage[] = [
  'Saved',
  'Drafting',
  'Applied',
  'Interview',
  'Offer',
  'Archived',
];

export function OpportunityIntelligenceView({
  preferences,
  trackedOpportunities,
  onSaveTracked,
  onUpdateStage,
  onUpdateNotes,
  onDeleteTracked,
}: {
  preferences: UserPreferences;
  trackedOpportunities: OpportunityRecord[];
  onSaveTracked: (opp: OpportunityRecord) => void;
  onUpdateStage: (opp: OpportunityRecord, stage: ApplicationStage) => void;
  onUpdateNotes: (opp: OpportunityRecord, notes: string) => void;
  onDeleteTracked: (opp: OpportunityRecord) => void;
}) {
  const [tab, setTab] = useState<OppTab>('discover');

  // Discovery search state
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [location, setLocation] = useState('Global');
  const [workMode, setWorkMode] = useState<string>('Any');
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [discoverError, setDiscoverError] = useState('');
  const [discovered, setDiscovered] = useState<OpportunityRecord[]>([]);
  const [searchNotes, setSearchNotes] = useState('');
  const [sources, setSources] = useState<Array<{ url: string; title: string }>>([]);

  // Fit & Kit shared selection
  const [selectedTitle, setSelectedTitle] = useState('');
  const [selectedOrg, setSelectedOrg] = useState('');
  const [selectedEligibility, setSelectedEligibility] = useState('');
  const [userBackground, setUserBackground] = useState(preferences.bioSummary);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    if (preferences.bioSummary && !userBackground) {
      setUserBackground(preferences.bioSummary);
    }
  }, [preferences.bioSummary, userBackground]);

  const [fitLoading, setFitLoading] = useState(false);
  const [fitError, setFitError] = useState('');
  const [fitResult, setFitResult] = useState<OpportunityFitResult | null>(null);

  const [kitLoading, setKitLoading] = useState(false);
  const [kitError, setKitError] = useState('');
  const [kitResult, setKitResult] = useState<ApplicationKitResult | null>(null);

  // Manual tracker entry
  const [manualOpen, setManualOpen] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualOrg, setManualOrg] = useState('');
  const [manualCat, setManualCat] = useState<OpportunityCategory>('Job');
  const [manualLocation, setManualLocation] = useState('');
  const [manualMode, setManualMode] = useState<WorkMode>('Remote');
  const [manualDeadline, setManualDeadline] = useState('');
  const [manualEligibility, setManualEligibility] = useState('');
  const [manualLink, setManualLink] = useState('');
  const [manualSource, setManualSource] = useState('');

  async function searchOpportunities(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim().length < 2) {
      setDiscoverError('Enter a role, field, fellowship, or opportunity keyword.');
      return;
    }
    setDiscoverError('');
    setDiscoverLoading(true);
    try {
      const res = await fetch('/api/ixora/opportunities/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: query.trim(), category, location, workMode }),
      });
      const json = await readApiJson<{
        opportunities?: OpportunityRecord[];
        searchNotes?: string;
        sources?: Array<{ url: string; title: string }>;
      }>(res, 'Discovery request failed.');
      setDiscovered(json.opportunities || []);
      setSearchNotes(json.searchNotes || '');
      setSources(json.sources || []);
    } catch (err) {
      setDiscoverError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setDiscoverLoading(false);
    }
  }

  function loadIntoAnalysis(opp: OpportunityRecord, target: 'fit' | 'kit') {
    setSelectedTitle(opp.title);
    setSelectedOrg(opp.organisation);
    setSelectedEligibility(opp.eligibility);
    setTab(target);
  }

  async function runFitAnalysis(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTitle.trim() || !selectedEligibility.trim() || userBackground.trim().length < 10) {
      setFitError('Provide the opportunity title, stated eligibility/requirements, and your background.');
      return;
    }
    setFitError('');
    setFitLoading(true);
    try {
      const res = await fetch('/api/ixora/opportunities/fit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          opportunityTitle: selectedTitle,
          organisation: selectedOrg || 'Organisation',
          eligibility: selectedEligibility,
          userBackground,
        }),
      });
      const json = await readApiJson<OpportunityFitResult>(
        res,
        'Fit analysis failed.'
      );
      setFitResult(json);
    } catch (err) {
      setFitError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setFitLoading(false);
    }
  }

  async function generateKit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTitle.trim() || userBackground.trim().length < 10) {
      setKitError('Enter the opportunity title and your background summary.');
      return;
    }
    setKitError('');
    setKitLoading(true);
    try {
      const res = await fetch('/api/ixora/opportunities/kit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          opportunityTitle: selectedTitle,
          organisation: selectedOrg || 'Organisation',
          eligibility: selectedEligibility,
          userBackground,
          voiceSample: preferences.voiceSample,
        }),
      });
      const json = await readApiJson<ApplicationKitResult>(
        res,
        'Application kit drafting failed.'
      );
      setKitResult(json);
    } catch (err) {
      setKitError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setKitLoading(false);
    }
  }

  function submitManualEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!manualTitle.trim() || !manualOrg.trim()) return;
    onSaveTracked({
      title: manualTitle.trim(),
      organisation: manualOrg.trim(),
      category: manualCat,
      location: manualLocation.trim() || 'Not specified',
      workMode: manualMode,
      eligibility: manualEligibility.trim() || 'Not specified — check official posting',
      deadline: manualDeadline.trim() || 'Not specified',
      applicationLink: manualLink.trim() || '',
      source: manualSource.trim() || 'Added manually',
      dateVerified: new Date().toISOString().slice(0, 10),
      stage: 'Saved',
      notes: '',
    });
    setManualTitle('');
    setManualOrg('');
    setManualLocation('');
    setManualDeadline('');
    setManualEligibility('');
    setManualLink('');
    setManualSource('');
    setManualOpen(false);
  }

  return (
    <div className="space-y-8">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#0D1B2A]">
          Opportunity Intelligence
        </h1>
        <p className="mt-2.5 text-[#475569] leading-relaxed">
          Discover real, source-linked jobs, internships, scholarships, fellowships, graduate programmes, competitions, and business opportunities. IXORA never invents opportunities, deadlines, or eligibility criteria—any missing detail is explicitly flagged for verification.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 p-1 bg-[#F0F2F5] w-fit">
        {[
          { id: 'discover' as OppTab, label: 'Discover' },
          { id: 'fit' as OppTab, label: 'Fit Analysis' },
          { id: 'kit' as OppTab, label: 'CV, Cover Letter & Interview' },
          { id: 'tracker' as OppTab, label: `Application Tracker (${trackedOpportunities.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 min-h-[44px] text-sm font-medium transition-colors whitespace-nowrap ${
              tab === t.id ? 'bg-[#0D1B2A] text-[#FAF8F3]' : 'text-[#475569] hover:text-[#0D1B2A]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Discover */}
      {tab === 'discover' && (
        <div className="space-y-8">
          <form onSubmit={searchOpportunities} className="bg-white p-6 border border-[#E5E7EB] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5 space-y-1.5">
                <label htmlFor="opp-q" className="block text-sm font-medium text-[#0D1B2A]">
                  Search keyword
                </label>
                <input
                  id="opp-q"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g., policy fellowship, corporate counsel graduate"
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                />
              </div>
              <div className="md:col-span-3 space-y-1.5">
                <label htmlFor="opp-cat" className="block text-sm font-medium text-[#0D1B2A]">
                  Category
                </label>
                <select
                  id="opp-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                >
                  <option value="All">All categories</option>
                  {OPPORTUNITY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2 space-y-1.5">
                <label htmlFor="opp-loc" className="block text-sm font-medium text-[#0D1B2A]">
                  Location
                </label>
                <input
                  id="opp-loc"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                />
              </div>
              <div className="md:col-span-2 space-y-1.5">
                <label htmlFor="opp-mode" className="block text-sm font-medium text-[#0D1B2A]">
                  Work mode
                </label>
                <select
                  id="opp-mode"
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value)}
                  className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                >
                  <option value="Any">Any</option>
                  <option value="Remote">Remote</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Onsite">Onsite</option>
                </select>
              </div>
            </div>
            {discoverError && <p role="alert" className="text-sm text-[#9B1C2C]">{discoverError}</p>}
            <button
              type="submit"
              disabled={discoverLoading}
              className="px-6 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42] disabled:opacity-60 inline-flex items-center gap-2"
            >
              {discoverLoading ? <CircleNotch className="w-4 h-4 animate-spin" weight="regular" /> : 'Search verified sources'}
            </button>
          </form>

          {searchNotes && (
            <p className="text-sm text-[#475569] bg-[#F0F2F5] p-4">
              {searchNotes}
            </p>
          )}

          {discovered.length > 0 ? (
            <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB] bg-white">
              {discovered.map((opp, idx) => (
                <article key={`${opp.title}-${idx}`} className="p-6 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                    <div>
                      <h3 className="font-display text-xl font-medium text-[#0D1B2A]">
                        {opp.title}
                      </h3>
                      <p className="text-sm text-[#475569] mt-1">
                        {opp.organisation} · {opp.category} · {opp.location} · {opp.workMode}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSaveTracked({ ...opp, stage: 'Saved' })}
                        className="px-4 py-2 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-xs font-medium hover:bg-[#162B42]"
                      >
                        Track
                      </button>
                      <button
                        type="button"
                        onClick={() => loadIntoAnalysis(opp, 'fit')}
                        className="px-4 py-2 min-h-[44px] bg-[#F3EDE0] text-[#0D1B2A] text-xs font-medium hover:bg-[#E7DEC8]"
                      >
                        Fit analysis
                      </button>
                      <button
                        type="button"
                        onClick={() => loadIntoAnalysis(opp, 'kit')}
                        className="px-4 py-2 min-h-[44px] bg-[#F0F2F5] text-[#0D1B2A] text-xs font-medium hover:bg-[#E5E7EB]"
                      >
                        Application kit
                      </button>
                    </div>
                  </div>

                  {/* All 9 required metadata fields presented cleanly as a ledger */}
                  <dl className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3 text-sm pt-2 border-t border-[#E5E7EB]">
                    <div>
                      <dt className="text-xs text-[#475569]">Eligibility requirements</dt>
                      <dd className="text-[#111827] mt-0.5">{opp.eligibility}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#475569]">Application deadline</dt>
                      <dd className="text-[#111827] font-medium mt-0.5 tabular-nums">{opp.deadline}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#475569]">Source & date verified</dt>
                      <dd className="text-[#111827] mt-0.5 tabular-nums">
                        {opp.source} · Verified {opp.dateVerified}
                      </dd>
                    </div>
                  </dl>

                  {opp.applicationLink && opp.applicationLink.startsWith('http') && (
                    <div>
                      <a
                        href={opp.applicationLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#7D5E21] hover:text-[#0D1B2A] underline underline-offset-4 min-h-[44px]"
                      >
                        Open application source
                        <ArrowUpRight className="w-4 h-4" weight="regular" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </article>
              ))}
              <SourceList sources={sources} />
            </div>
          ) : (
            <div className="bg-[#F0F2F5] p-8 text-sm text-[#475569] leading-relaxed">
              Run a search above to retrieve live, source-linked opportunities via Google Search grounding. You can also add an opportunity you found yourself inside the Application Tracker tab.
            </div>
          )}
        </div>
      )}

      {/* Fit Analysis */}
      {tab === 'fit' && (
        <div className="space-y-6">
          <form onSubmit={runFitAnalysis} className="bg-white p-6 border border-[#E5E7EB] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="fit-title" className="block text-sm font-medium text-[#0D1B2A]">
                  Opportunity title
                </label>
                <input
                  id="fit-title"
                  type="text"
                  value={selectedTitle}
                  onChange={(e) => setSelectedTitle(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="fit-org" className="block text-sm font-medium text-[#0D1B2A]">
                  Organisation
                </label>
                <input
                  id="fit-org"
                  type="text"
                  value={selectedOrg}
                  onChange={(e) => setSelectedOrg(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="fit-elig" className="block text-sm font-medium text-[#0D1B2A]">
                Published eligibility & requirements
              </label>
              <textarea
                id="fit-elig"
                rows={4}
                value={selectedEligibility}
                onChange={(e) => setSelectedEligibility(e.target.value)}
                placeholder="Paste the exact requirements from the official listing."
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm resize-y"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="fit-bg" className="block text-sm font-medium text-[#0D1B2A]">
                Your background, skills, and experience
              </label>
              <textarea
                id="fit-bg"
                rows={4}
                value={userBackground}
                onChange={(e) => setUserBackground(e.target.value)}
                placeholder="Summarize your education, projects, roles, and relevant achievements."
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm resize-y"
              />
            </div>
            {fitError && <p role="alert" className="text-sm text-[#9B1C2C]">{fitError}</p>}
            <button
              type="submit"
              disabled={fitLoading}
              className="px-6 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42] disabled:opacity-60 inline-flex items-center gap-2"
            >
              {fitLoading ? <CircleNotch className="w-4 h-4 animate-spin" weight="regular" /> : 'Analyse fit'}
            </button>
          </form>

          {fitResult && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white p-6 border border-[#E5E7EB] space-y-2">
                  <h3 className="font-display text-base font-medium text-[#0E5A47]">Requirements you meet</h3>
                  <ul className="space-y-1.5 text-sm text-[#111827]">
                    {fitResult.meets.map((m, i) => <li key={i}>{m}</li>)}
                  </ul>
                </div>
                <div className="bg-white p-6 border border-[#E5E7EB] space-y-2">
                  <h3 className="font-display text-base font-medium text-[#9B1C2C]">Requirements missing or unclear</h3>
                  <ul className="space-y-1.5 text-sm text-[#111827]">
                    {fitResult.missing.map((m, i) => <li key={i}>{m}</li>)}
                  </ul>
                </div>
                <div className="bg-white p-6 border border-[#E5E7EB] space-y-2">
                  <h3 className="font-display text-base font-medium text-[#0D1B2A]">Evidence to provide</h3>
                  <ul className="space-y-1.5 text-sm text-[#475569]">
                    {fitResult.evidenceToProvide.map((m, i) => <li key={i}>{m}</li>)}
                  </ul>
                </div>
                <div className="bg-white p-6 border border-[#E5E7EB] space-y-2">
                  <h3 className="font-display text-base font-medium text-[#0D1B2A]">How to strengthen your application</h3>
                  <ul className="space-y-1.5 text-sm text-[#475569]">
                    {fitResult.improvements.map((m, i) => <li key={i}>{m}</li>)}
                  </ul>
                </div>
              </div>
              <p className="text-xs text-[#475569]">{fitResult.disclaimer}</p>
            </div>
          )}
        </div>
      )}

      {/* Application Kit */}
      {tab === 'kit' && (
        <div className="space-y-6">
          <form onSubmit={generateKit} className="bg-white p-6 border border-[#E5E7EB] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="kit-title" className="block text-sm font-medium text-[#0D1B2A]">
                  Opportunity title
                </label>
                <input
                  id="kit-title"
                  type="text"
                  value={selectedTitle}
                  onChange={(e) => setSelectedTitle(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="kit-org" className="block text-sm font-medium text-[#0D1B2A]">
                  Organisation
                </label>
                <input
                  id="kit-org"
                  type="text"
                  value={selectedOrg}
                  onChange={(e) => setSelectedOrg(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="kit-elig" className="block text-sm font-medium text-[#0D1B2A]">
                Role requirements (optional)
              </label>
              <textarea
                id="kit-elig"
                rows={3}
                value={selectedEligibility}
                onChange={(e) => setSelectedEligibility(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm resize-y"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="kit-bg" className="block text-sm font-medium text-[#0D1B2A]">
                Your verified background
              </label>
              <textarea
                id="kit-bg"
                rows={4}
                value={userBackground}
                onChange={(e) => setUserBackground(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm resize-y"
              />
            </div>
            {kitError && <p role="alert" className="text-sm text-[#9B1C2C]">{kitError}</p>}
            <button
              type="submit"
              disabled={kitLoading}
              className="px-6 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42] disabled:opacity-60 inline-flex items-center gap-2"
            >
              {kitLoading ? <CircleNotch className="w-4 h-4 animate-spin" weight="regular" /> : 'Draft CV, cover letter & prep'}
            </button>
          </form>

          {kitResult && (
            <div className="space-y-6">
              <div className="bg-white p-6 border border-[#E5E7EB] space-y-3">
                <h3 className="font-display text-lg font-medium text-[#0D1B2A]">Tailored CV bullet refinements</h3>
                <ul className="space-y-2 text-sm text-[#111827] leading-relaxed">
                  {kitResult.cvBullets.map((b, i) => <li key={i}>{b}</li>)}
                </ul>
              </div>
              <div className="bg-white p-6 border border-[#E5E7EB] space-y-3">
                <h3 className="font-display text-lg font-medium text-[#0D1B2A]">Cover letter draft</h3>
                <div className="p-4 bg-[#FAF8F3] border border-[#E5E7EB] text-sm text-[#111827] whitespace-pre-wrap leading-relaxed">
                  {kitResult.coverLetter}
                </div>
              </div>
              <div className="bg-white p-6 border border-[#E5E7EB] space-y-4">
                <h3 className="font-display text-lg font-medium text-[#0D1B2A]">Interview preparation</h3>
                <div className="divide-y divide-[#E5E7EB]">
                  {kitResult.interviewQuestions.map((q, i) => (
                    <div key={i} className="py-3.5 first:pt-1 last:pb-1 space-y-1">
                      <p className="text-sm font-medium text-[#0D1B2A]">{q.question}</p>
                      <p className="text-xs text-[#7D5E21]">Focus: {q.focus}</p>
                      <p className="text-sm text-[#475569]">{q.framework}</p>
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-xs text-[#475569]">{kitResult.caveat}</p>
            </div>
          )}
        </div>
      )}

      {/* Application Tracker */}
      {tab === 'tracker' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-medium text-[#0D1B2A]">
              Your application ledger
            </h2>
            <button
              type="button"
              onClick={() => setManualOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42]"
            >
              <Plus className="w-4 h-4 text-[#D4B06A]" weight="regular" aria-hidden="true" />
              Add opportunity manually
            </button>
          </div>

          {manualOpen && (
            <form onSubmit={submitManualEntry} className="bg-white p-6 border border-[#E5E7EB] space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="m-title" className="block text-sm font-medium text-[#0D1B2A]">Title *</label>
                  <input id="m-title" required type="text" value={manualTitle} onChange={(e) => setManualTitle(e.target.value)} className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm" />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="m-org" className="block text-sm font-medium text-[#0D1B2A]">Organisation *</label>
                  <input id="m-org" required type="text" value={manualOrg} onChange={(e) => setManualOrg(e.target.value)} className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm" />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="m-cat" className="block text-sm font-medium text-[#0D1B2A]">Category</label>
                  <select id="m-cat" value={manualCat} onChange={(e) => setManualCat(e.target.value as OpportunityCategory)} className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm">
                    {OPPORTUNITY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="m-loc" className="block text-sm font-medium text-[#0D1B2A]">Location</label>
                  <input id="m-loc" type="text" value={manualLocation} onChange={(e) => setManualLocation(e.target.value)} className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm" />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="m-mode" className="block text-sm font-medium text-[#0D1B2A]">Work mode</label>
                  <select id="m-mode" value={manualMode} onChange={(e) => setManualMode(e.target.value as WorkMode)} className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm">
                    <option value="Remote">Remote</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Onsite">Onsite</option>
                    <option value="Not specified">Not specified</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="m-dl" className="block text-sm font-medium text-[#0D1B2A]">Deadline</label>
                  <input id="m-dl" type="text" value={manualDeadline} onChange={(e) => setManualDeadline(e.target.value)} placeholder="e.g., 2027-02-15" className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm" />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <label htmlFor="m-link" className="block text-sm font-medium text-[#0D1B2A]">Application link</label>
                  <input id="m-link" type="url" value={manualLink} onChange={(e) => setManualLink(e.target.value)} placeholder="https://..." className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm" />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="m-src" className="block text-sm font-medium text-[#0D1B2A]">Source</label>
                  <input id="m-src" type="text" value={manualSource} onChange={(e) => setManualSource(e.target.value)} className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm" />
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="m-elig" className="block text-sm font-medium text-[#0D1B2A]">Eligibility notes</label>
                <textarea id="m-elig" rows={2} value={manualEligibility} onChange={(e) => setManualEligibility(e.target.value)} className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#D5D9DF] text-sm" />
              </div>
              <button type="submit" className="px-5 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium">
                Save to tracker
              </button>
            </form>
          )}

          {trackedOpportunities.length === 0 ? (
            <div className="bg-[#F0F2F5] p-8 text-sm text-[#475569]">
              No applications tracked yet. Click “Track” on any discovered opportunity or add one manually above.
            </div>
          ) : (
            <div className="bg-white border border-[#E5E7EB] overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm min-w-[760px]">
                <thead>
                  <tr className="border-b border-[#D5D9DF] text-[#475569]">
                    <th className="py-3 px-4 font-medium">Opportunity</th>
                    <th className="py-3 px-4 font-medium">Type & Location</th>
                    <th className="py-3 px-4 font-medium">Deadline</th>
                    <th className="py-3 px-4 font-medium">Stage</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {trackedOpportunities.map((opp, i) => {
                    const rowKey = opp.id ?? `${opp.title}-${i}`;
                    const isEditingNote = editingNoteId === rowKey;
                    return (
                      <tr key={rowKey} className="border-b border-[#E5E7EB] last:border-b-0">
                        <td className="py-3 px-4 align-top">
                          <p className="font-medium text-[#0D1B2A]">{opp.title}</p>
                          <p className="text-xs text-[#475569]">{opp.organisation}</p>
                          {isEditingNote ? (
                            <div className="mt-2 space-y-2 max-w-xs">
                              <textarea
                                rows={2}
                                value={noteDraft}
                                onChange={(e) => setNoteDraft(e.target.value)}
                                placeholder="Add application notes, contact details, or reminders"
                                className="w-full px-2.5 py-1.5 bg-[#FAF8F3] border border-[#D5D9DF] text-xs"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateNotes(opp, noteDraft);
                                    setEditingNoteId(null);
                                  }}
                                  className="px-2.5 py-1 bg-[#0D1B2A] text-[#FAF8F3] text-xs font-medium"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingNoteId(null)}
                                  className="px-2.5 py-1 bg-[#F0F2F5] text-[#475569] text-xs"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : opp.notes ? (
                            <p className="mt-1 text-xs text-[#475569] line-clamp-2">{opp.notes}</p>
                          ) : null}
                        </td>
                        <td className="py-3 px-4 align-top text-[#475569]">
                          {opp.category} · {opp.workMode} · {opp.location}
                        </td>
                        <td className="py-3 px-4 align-top tabular-nums text-[#111827]">
                          {opp.deadline}
                        </td>
                        <td className="py-3 px-4 align-top">
                          <select
                            aria-label={`Stage for ${opp.title}`}
                            value={opp.stage || 'Saved'}
                            onChange={(e) => onUpdateStage(opp, e.target.value as ApplicationStage)}
                            className="min-h-[38px] px-2.5 bg-[#FAF8F3] border border-[#D5D9DF] text-xs font-medium text-[#0D1B2A]"
                          >
                            {STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                          </select>
                        </td>
                        <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(rowKey);
                              setNoteDraft(opp.notes || '');
                            }}
                            className="text-xs font-medium text-[#475569] hover:text-[#0D1B2A] mr-3"
                          >
                            Notes
                          </button>
                          <button
                            type="button"
                            onClick={() => loadIntoAnalysis(opp, 'fit')}
                            className="text-xs font-medium text-[#7D5E21] hover:text-[#0D1B2A] mr-3"
                          >
                            Fit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTracked(opp)}
                            aria-label={`Remove ${opp.title}`}
                            className="text-[#9B1C2C] hover:opacity-75 inline-flex items-center"
                          >
                            <Trash className="w-4 h-4" weight="regular" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
