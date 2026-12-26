import { useState } from 'react';
import { ArrowRight, ArrowUpRight, BookmarkSimple, CircleNotch } from '@phosphor-icons/react';
import type {
  ModuleKey,
  ProfileReviewResult,
  SocialTrendItem,
  UserPreferences,
  VocabularyResult,
} from '../types';
import { readApiJson } from '../utils/api';
import { SourceList } from './SourceList';

type SocialTab = 'trends' | 'vocabulary' | 'profile';

export function SocialIntelligenceView({
  preferences,
  onSaveInsight,
  onSendToStudio,
  onAskFio,
}: {
  preferences: UserPreferences;
  onSaveInsight: (insight: {
    module: ModuleKey;
    title: string;
    summary: string;
    sourceUrl?: string;
    sourceTitle?: string;
    tags: string[];
  }) => void;
  onSendToStudio: (rawIdea: string) => void;
  onAskFio: (context: string, prompt: string) => void;
}) {
  const [tab, setTab] = useState<SocialTab>('trends');

  // Trends state
  const [trendTopic, setTrendTopic] = useState('');
  const [region, setRegion] = useState('Global');
  const [trendLoading, setTrendLoading] = useState(false);
  const [trendError, setTrendError] = useState('');
  const [trendResult, setTrendResult] = useState<{
    briefingSummary: string;
    trends: SocialTrendItem[];
    visibilityRecommendations: string[];
    note: string;
    sources: Array<{ url: string; title: string }>;
    retrievedAt: string;
  } | null>(null);

  // Vocabulary state
  const [vocabTopic, setVocabTopic] = useState('');
  const [vocabAudience, setVocabAudience] = useState('Informed cross-industry readers');
  const [vocabLoading, setVocabLoading] = useState(false);
  const [vocabError, setVocabError] = useState('');
  const [vocabResult, setVocabResult] = useState<VocabularyResult | null>(null);

  // LinkedIn profile review state
  const [headline, setHeadline] = useState('');
  const [about, setAbout] = useState('');
  const [experience, setExperience] = useState('');
  const [goal, setGoal] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileResult, setProfileResult] = useState<ProfileReviewResult | null>(null);

  async function fetchTrends(e: React.FormEvent) {
    e.preventDefault();
    if (trendTopic.trim().length < 2) {
      setTrendError('Enter a topic or industry to research.');
      return;
    }
    setTrendError('');
    setTrendLoading(true);
    try {
      const res = await fetch('/api/ixora/social/trends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: trendTopic.trim(),
          region,
          interests: preferences.interests,
        }),
      });
      const json = await readApiJson<{
        briefingSummary: string;
        trends: SocialTrendItem[];
        visibilityRecommendations: string[];
        note: string;
        sources: Array<{ url: string; title: string }>;
        retrievedAt: string;
      }>(res, 'Could not retrieve trends.');
      setTrendResult(json);
    } catch (err) {
      setTrendError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setTrendLoading(false);
    }
  }

  async function fetchVocabulary(e: React.FormEvent) {
    e.preventDefault();
    if (vocabTopic.trim().length < 2) {
      setVocabError('Enter a subject or industry.');
      return;
    }
    setVocabError('');
    setVocabLoading(true);
    try {
      const res = await fetch('/api/ixora/social/vocabulary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: vocabTopic.trim(),
          audience: vocabAudience.trim(),
        }),
      });
      const json = await readApiJson<VocabularyResult>(
        res,
        'Could not build vocabulary brief.'
      );
      setVocabResult(json);
    } catch (err) {
      setVocabError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setVocabLoading(false);
    }
  }

  async function runProfileReview(e: React.FormEvent) {
    e.preventDefault();
    if (!headline.trim() && !about.trim()) {
      setProfileError('Paste at least your headline or About summary.');
      return;
    }
    setProfileError('');
    setProfileLoading(true);
    try {
      const res = await fetch('/api/ixora/social/profile-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ headline, about, experience, goal }),
      });
      const json = await readApiJson<ProfileReviewResult>(
        res,
        'Could not review profile.'
      );
      setProfileResult(json);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setProfileLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#0D1B2A]">
          Social Intelligence
        </h1>
        <p className="mt-2.5 text-[#475569] leading-relaxed">
          Understand public conversations, emerging industry discussions, vocabulary, and visibility positioning. IXORA relies on public sources and user-provided information—it never claims private platform analytics or guaranteed reach.
        </p>
      </div>

      {/* Interactive segmented tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-[#F0F2F5] w-fit">
        {[
          { id: 'trends' as SocialTab, label: 'Trends & Briefing' },
          { id: 'vocabulary' as SocialTab, label: 'Vocabulary Intelligence' },
          { id: 'profile' as SocialTab, label: 'LinkedIn Profile Review' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-4 py-2 min-h-[44px] text-sm font-medium transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-[#0D1B2A] text-[#FAF8F3]'
                : 'text-[#475569] hover:text-[#0D1B2A]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Trends & Briefing */}
      {tab === 'trends' && (
        <div className="space-y-8">
          <form onSubmit={fetchTrends} className="bg-white p-6 border border-[#E5E7EB] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-7 space-y-1.5">
                <label htmlFor="social-topic" className="block text-sm font-medium text-[#0D1B2A]">
                  Topic or industry conversation
                </label>
                <input
                  id="social-topic"
                  type="text"
                  value={trendTopic}
                  onChange={(e) => setTrendTopic(e.target.value)}
                  placeholder="e.g., AI governance in banking, cross-border fintech regulation"
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm text-[#111827]"
                />
              </div>
              <div className="md:col-span-3 space-y-1.5">
                <label htmlFor="social-region" className="block text-sm font-medium text-[#0D1B2A]">
                  Region
                </label>
                <input
                  id="social-region"
                  type="text"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm text-[#111827]"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={trendLoading}
                  className="w-full min-h-[44px] px-4 bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {trendLoading ? <CircleNotch className="w-4 h-4 animate-spin" weight="regular" /> : 'Generate brief'}
                </button>
              </div>
            </div>
            {trendError && <p role="alert" className="text-sm text-[#9B1C2C]">{trendError}</p>}
          </form>

          {trendResult ? (
            <div className="space-y-6">
              <div className="bg-[#0D1B2A] text-[#FAF8F3] p-6 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h2 className="font-display text-xl font-medium text-[#FAF8F3]">
                    Daily social intelligence briefing
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveInsight({
                        module: 'social',
                        title: `Social briefing: ${trendTopic || 'Topic'}`,
                        summary: trendResult.briefingSummary,
                        sourceUrl: trendResult.sources[0]?.url,
                        sourceTitle: trendResult.sources[0]?.title,
                        tags: ['Social', region],
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] bg-[#FAF8F3] text-[#0D1B2A] text-xs font-medium hover:bg-[#F3EDE0]"
                  >
                    <BookmarkSimple className="w-3.5 h-3.5 text-[#7D5E21]" weight="regular" aria-hidden="true" />
                    Save briefing
                  </button>
                </div>
                <p className="text-sm text-[#FAF8F3] leading-relaxed">
                  {trendResult.briefingSummary}
                </p>
                <p className="text-xs text-[#B5C1CF]">
                  Retrieved {trendResult.retrievedAt.slice(0, 10)} · {trendResult.note}
                </p>
              </div>

              <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB] bg-white">
                {trendResult.trends.map((item, idx) => (
                  <article key={idx} className="p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <h3 className="font-display text-lg font-medium text-[#0D1B2A]">
                        {item.topic}
                      </h3>
                      <p className="text-sm text-[#111827] leading-relaxed">
                        {item.conversationSummary}
                      </p>
                      <p className="text-sm text-[#475569]">
                        <span className="font-medium text-[#0D1B2A]">Why it matters: </span>
                        {item.whyItMatters}
                      </p>
                      <p className="text-sm text-[#475569]">
                        <span className="font-medium text-[#0D1B2A]">Content opportunity: </span>
                        {item.contentAngle}
                      </p>
                      <p className="text-xs text-[#475569]">Audience: {item.audience}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          onSendToStudio(`${item.topic}\n\n${item.conversationSummary}\n\nAngle: ${item.contentAngle}`)
                        }
                        className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#7D5E21] hover:text-[#0D1B2A] min-h-[44px]"
                      >
                        Draft in Content Studio
                        <ArrowRight className="w-4 h-4 ixora-btn-arrow" weight="regular" aria-hidden="true" />
                      </button>
                      {item.sourceUrl && item.sourceUrl.startsWith('http') && (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#475569] hover:text-[#0D1B2A] underline underline-offset-2 min-h-[44px]"
                        >
                          {item.sourceTitle || 'Source'}
                          <ArrowUpRight className="w-3 h-3" weight="regular" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>

              <div className="bg-[#F0F2F5] p-6 space-y-2">
                <h3 className="font-display text-base font-medium text-[#0D1B2A]">
                  Personalised visibility recommendations
                </h3>
                <ul className="space-y-1.5 text-sm text-[#111827]">
                  {trendResult.visibilityRecommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>

              <SourceList sources={trendResult.sources} />
            </div>
          ) : (
            <div className="bg-[#F0F2F5] p-8 text-sm text-[#475569]">
              Enter a topic above to retrieve grounded public conversations, content opportunities, and a daily briefing.
            </div>
          )}
        </div>
      )}

      {/* Vocabulary Intelligence */}
      {tab === 'vocabulary' && (
        <div className="space-y-8">
          <form onSubmit={fetchVocabulary} className="bg-white p-6 border border-[#E5E7EB] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-6 space-y-1.5">
                <label htmlFor="vocab-topic" className="block text-sm font-medium text-[#0D1B2A]">
                  Domain or topic
                </label>
                <input
                  id="vocab-topic"
                  type="text"
                  value={vocabTopic}
                  onChange={(e) => setVocabTopic(e.target.value)}
                  placeholder="e.g., Maritime decarbonisation, venture term sheets"
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm text-[#111827]"
                />
              </div>
              <div className="md:col-span-4 space-y-1.5">
                <label htmlFor="vocab-audience" className="block text-sm font-medium text-[#0D1B2A]">
                  Target audience
                </label>
                <input
                  id="vocab-audience"
                  type="text"
                  value={vocabAudience}
                  onChange={(e) => setVocabAudience(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm text-[#111827]"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={vocabLoading}
                  className="w-full min-h-[44px] px-4 bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42] disabled:opacity-60 inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {vocabLoading ? <CircleNotch className="w-4 h-4 animate-spin" weight="regular" /> : 'Extract terms'}
                </button>
              </div>
            </div>
            {vocabError && <p role="alert" className="text-sm text-[#9B1C2C]">{vocabError}</p>}
          </form>

          {vocabResult ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-medium text-[#0D1B2A]">
                  Vocabulary brief: {vocabResult.topic}
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    onSaveInsight({
                      module: 'social',
                      title: `Vocabulary: ${vocabResult.topic}`,
                      summary: `Keywords: ${vocabResult.keywords.join(', ')}. Terms: ${vocabResult.terminology.map((t) => t.term).join(', ')}.`,
                      tags: ['Vocabulary', vocabResult.topic],
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] bg-white border border-[#D5D9DF] text-sm font-medium text-[#0D1B2A] hover:bg-[#F0F2F5]"
                >
                  <BookmarkSimple className="w-4 h-4 text-[#7D5E21]" weight="regular" aria-hidden="true" />
                  Save vocabulary
                </button>
              </div>

              <div className="bg-white p-6 border border-[#E5E7EB] overflow-x-auto">
                <h3 className="font-display text-lg font-medium text-[#0D1B2A] mb-3">
                  Industry-specific terminology
                </h3>
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#D5D9DF] text-[#475569]">
                      <th className="py-2.5 pr-4 font-medium w-1/3">Term</th>
                      <th className="py-2.5 font-medium">Plain-language definition</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vocabResult.terminology.map((row, i) => (
                      <tr key={i} className="border-b border-[#E5E7EB] last:border-b-0">
                        <td className="py-3 pr-4 font-medium text-[#0D1B2A] align-top">{row.term}</td>
                        <td className="py-3 text-[#475569] leading-relaxed">{row.definition}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white p-6 border border-[#E5E7EB] space-y-2.5">
                  <h3 className="font-display text-base font-medium text-[#0D1B2A]">
                    Relevant keywords & emerging expressions
                  </h3>
                  <p className="text-sm text-[#111827] leading-relaxed">
                    {vocabResult.keywords.join(', ')}
                  </p>
                  <p className="text-xs font-medium text-[#7D5E21] pt-2">Emerging expressions</p>
                  <ul className="space-y-1 text-sm text-[#475569]">
                    {vocabResult.emergingExpressions.map((exp, i) => (
                      <li key={i}>{exp}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-white p-6 border border-[#E5E7EB] space-y-2.5">
                  <h3 className="font-display text-base font-medium text-[#0D1B2A]">
                    Search-intent phrases & questions
                  </h3>
                  <ul className="space-y-1.5 text-sm text-[#111827]">
                    {vocabResult.searchIntentPhrases.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                  <p className="text-xs font-medium text-[#7D5E21] pt-2">Related questions</p>
                  <ul className="space-y-1 text-sm text-[#475569]">
                    {vocabResult.relatedQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="bg-[#F0F2F5] p-6 space-y-3">
                <h3 className="font-display text-base font-medium text-[#0D1B2A]">
                  Audience-specific language
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-[#D5D9DF] pt-4">
                  {vocabResult.audienceLanguage.map((al, i) => (
                    <div key={i}>
                      <p className="text-xs font-medium text-[#7D5E21]">{al.audience}</p>
                      <p className="text-sm text-[#111827] mt-1">{al.phrasing}</p>
                    </div>
                  ))}
                </div>
              </div>

              <SourceList sources={vocabResult.sources} />
            </div>
          ) : (
            <div className="bg-[#F0F2F5] p-8 text-sm text-[#475569]">
              Extract terminology, search-intent phrases, emerging expressions, and audience phrasing for any industry or field.
            </div>
          )}
        </div>
      )}

      {/* LinkedIn Profile Review */}
      {tab === 'profile' && (
        <div className="space-y-8">
          <form onSubmit={runProfileReview} className="bg-white p-6 border border-[#E5E7EB] space-y-4">
            <p className="text-sm text-[#475569]">
              Paste your own LinkedIn text below. IXORA reviews only the information you provide—it does not scrape private accounts or promise recruiting outcomes.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="li-headline" className="block text-sm font-medium text-[#0D1B2A]">
                  Current headline
                </label>
                <input
                  id="li-headline"
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Paste your LinkedIn headline"
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="li-goal" className="block text-sm font-medium text-[#0D1B2A]">
                  Target visibility goal
                </label>
                <input
                  id="li-goal"
                  type="text"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="e.g., Attract policy fellowships or advisory work"
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="li-about" className="block text-sm font-medium text-[#0D1B2A]">
                About section
              </label>
              <textarea
                id="li-about"
                rows={4}
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                placeholder="Paste your About text"
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm resize-y"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="li-exp" className="block text-sm font-medium text-[#0D1B2A]">
                Experience summary (optional)
              </label>
              <textarea
                id="li-exp"
                rows={3}
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder="Key roles, projects, or publications"
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm resize-y"
              />
            </div>
            {profileError && <p role="alert" className="text-sm text-[#9B1C2C]">{profileError}</p>}
            <button
              type="submit"
              disabled={profileLoading}
              className="px-6 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42] disabled:opacity-60 inline-flex items-center gap-2"
            >
              {profileLoading ? <CircleNotch className="w-4 h-4 animate-spin" weight="regular" /> : 'Review profile'}
            </button>
          </form>

          {profileResult && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white p-6 border border-[#E5E7EB] space-y-2">
                  <h3 className="font-display text-base font-medium text-[#0E5A47]">Strengths</h3>
                  <ul className="space-y-1.5 text-sm text-[#111827]">
                    {profileResult.strengths.map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
                <div className="bg-white p-6 border border-[#E5E7EB] space-y-2">
                  <h3 className="font-display text-base font-medium text-[#9B1C2C]">Positioning gaps</h3>
                  <ul className="space-y-1.5 text-sm text-[#111827]">
                    {profileResult.positioningGaps.map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
              </div>
              <div className="bg-[#F0F2F5] p-6 space-y-3">
                <h3 className="font-display text-base font-medium text-[#0D1B2A]">Headline options</h3>
                <ul className="divide-y divide-[#D5D9DF] border-y border-[#D5D9DF]">
                  {profileResult.headlineOptions.map((h, i) => (
                    <li key={i} className="py-3 text-sm font-medium text-[#0D1B2A]">
                      {h}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white p-6 border border-[#E5E7EB] space-y-2">
                  <h3 className="font-display text-base font-medium text-[#0D1B2A]">About recommendations</h3>
                  <ul className="space-y-1.5 text-sm text-[#475569]">
                    {profileResult.aboutRecommendations.map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                </div>
                <div className="bg-white p-6 border border-[#E5E7EB] space-y-2">
                  <h3 className="font-display text-base font-medium text-[#0D1B2A]">Visibility actions & keywords</h3>
                  <p className="text-xs text-[#7D5E21]">
                    Keywords: {profileResult.keywordAlignment.join(', ')}
                  </p>
                  <ul className="space-y-1.5 text-sm text-[#475569]">
                    {profileResult.visibilityActions.map((a, i) => <li key={i}>{a}</li>)}
                  </ul>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#475569]">{profileResult.disclaimer}</p>
                <button
                  type="button"
                  onClick={() =>
                    onAskFio(
                      `LinkedIn Review. Headline: ${headline}. Positioning gaps: ${profileResult.positioningGaps.join('; ')}`,
                      'Help me plan 4 practical weekly content themes aligned with my updated positioning.'
                    )
                  }
                  className="text-sm font-medium text-[#7D5E21] hover:text-[#0D1B2A] min-h-[44px]"
                >
                  Plan content with FIO
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
