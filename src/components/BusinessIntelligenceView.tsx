import { useState } from 'react';
import { BookmarkSimple, ChatText, CircleNotch } from '@phosphor-icons/react';
import type { BusinessResearchResult, ModuleKey } from '../types';
import { EQUITY_LESSONS } from '../data/referenceData';
import { readApiJson } from '../utils/api';
import { SourceList } from './SourceList';

export function BusinessIntelligenceView({
  onSaveInsight,
  onAskFio,
}: {
  onSaveInsight: (insight: {
    module: ModuleKey;
    title: string;
    summary: string;
    sourceUrl?: string;
    sourceTitle?: string;
    tags: string[];
  }) => void;
  onAskFio: (context: string, prompt: string) => void;
}) {
  const [tab, setTab] = useState<'research' | 'equity'>('research');
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'company' | 'industry' | 'comparison' | 'ma'>('company');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<BusinessResearchResult | null>(null);
  const [activeLessonId, setActiveLessonId] = useState(EQUITY_LESSONS[0].id);

  const activeLesson =
    EQUITY_LESSONS.find((l) => l.id === activeLessonId) ?? EQUITY_LESSONS[0];

  async function runResearch(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim().length < 2) {
      setError('Enter a company, industry, merger, or comparison query.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/ixora/business/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: query.trim(), mode }),
      });
      const json = await readApiJson<BusinessResearchResult>(
        res,
        'Business research failed.'
      );
      setResult(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#0D1B2A]">
          Business Intelligence
        </h1>
        <p className="mt-2.5 text-[#475569] leading-relaxed">
          Research companies, industries, competitors, mergers, expansions, and business terminology from public sources—plus an educational Equity Learning guide. IXORA does not invent live stock prices, financial statements, or investment recommendations.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 p-1 bg-[#F0F2F5] w-fit">
        <button
          type="button"
          onClick={() => setTab('research')}
          className={`px-4 py-2 min-h-[44px] text-sm font-medium transition-colors whitespace-nowrap ${
            tab === 'research' ? 'bg-[#0D1B2A] text-[#FAF8F3]' : 'text-[#475569] hover:text-[#0D1B2A]'
          }`}
        >
          Company & Market Workspace
        </button>
        <button
          type="button"
          onClick={() => setTab('equity')}
          className={`px-4 py-2 min-h-[44px] text-sm font-medium transition-colors whitespace-nowrap ${
            tab === 'equity' ? 'bg-[#0D1B2A] text-[#FAF8F3]' : 'text-[#475569] hover:text-[#0D1B2A]'
          }`}
        >
          Equity Learning
        </button>
      </div>

      {tab === 'research' && (
        <div className="space-y-8">
          <form onSubmit={runResearch} className="bg-white p-6 border border-[#E5E7EB] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-6 space-y-1.5">
                <label htmlFor="biz-q" className="block text-sm font-medium text-[#0D1B2A]">
                  Company, sector, or corporate development
                </label>
                <input
                  id="biz-q"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g., Maersk logistics expansion, or Stripe vs Adyen"
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                />
              </div>
              <div className="md:col-span-4 space-y-1.5">
                <label htmlFor="biz-mode" className="block text-sm font-medium text-[#0D1B2A]">
                  Research lens
                </label>
                <select
                  id="biz-mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as typeof mode)}
                  className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                >
                  <option value="company">Company profile</option>
                  <option value="ma">Mergers & acquisitions</option>
                  <option value="industry">Industry & market trends</option>
                  <option value="comparison">Company comparison</option>
                </select>
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[44px] px-4 bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42] disabled:opacity-60 inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {loading ? <CircleNotch className="w-4 h-4 animate-spin" weight="regular" /> : 'Research'}
                </button>
              </div>
            </div>
            {error && <p role="alert" className="text-sm text-[#9B1C2C]">{error}</p>}
          </form>

          {result ? (
            <div className="space-y-6">
              <div className="bg-white p-6 border border-[#E5E7EB] space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-medium text-[#0D1B2A]">
                      {result.companyOrTopic}
                    </h2>
                    <p className="text-xs text-[#475569] mt-1 tabular-nums">
                      Retrieved {result.retrievedAt.slice(0, 10)} · {result.sources.length} source{result.sources.length === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onSaveInsight({
                          module: 'business',
                          title: result.companyOrTopic,
                          summary: result.summary,
                          sourceUrl: result.sources[0]?.url,
                          sourceTitle: result.sources[0]?.title,
                          tags: ['Business', mode],
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] bg-[#FAF8F3] border border-[#E5E7EB] text-xs font-medium text-[#0D1B2A] hover:bg-[#F3EDE0]"
                    >
                      <BookmarkSimple className="w-3.5 h-3.5 text-[#7D5E21]" weight="regular" aria-hidden="true" />
                      Save dossier
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onAskFio(
                          `Business dossier: ${result.companyOrTopic}\n${result.summary}\nPeers: ${result.competitorsAndPeers.join(', ')}`,
                          `What legal, regulatory, and career implications connect to ${result.companyOrTopic}?`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] bg-[#0D1B2A] text-xs font-medium text-[#FAF8F3] hover:bg-[#162B42]"
                    >
                      <ChatText className="w-3.5 h-3.5 text-[#D4B06A]" weight="regular" aria-hidden="true" />
                      Connect via FIO
                    </button>
                  </div>
                </div>
                <p className="text-sm text-[#111827] leading-relaxed">{result.summary}</p>
                <p className="text-sm text-[#475569] leading-relaxed">{result.background}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-6 border border-[#E5E7EB] space-y-2.5">
                  <h3 className="font-display text-base font-medium text-[#0D1B2A]">
                    Industry & core activities
                  </h3>
                  <ul className="space-y-1.5 text-sm text-[#475569]">
                    {result.industryAndActivities.map((a, i) => <li key={i}>{a}</li>)}
                  </ul>
                </div>
                <div className="bg-white p-6 border border-[#E5E7EB] space-y-2.5">
                  <h3 className="font-display text-base font-medium text-[#0D1B2A]">
                    Competitors & peers
                  </h3>
                  <p className="text-sm text-[#111827]">{result.competitorsAndPeers.join(', ')}</p>
                  <h4 className="font-display text-sm font-medium text-[#0D1B2A] pt-2">Market trends</h4>
                  <ul className="space-y-1 text-sm text-[#475569]">
                    {result.marketTrends.map((t, i) => <li key={i}>{t}</li>)}
                  </ul>
                </div>
              </div>

              <div className="bg-white p-6 border border-[#E5E7EB] space-y-3">
                <h3 className="font-display text-lg font-medium text-[#0D1B2A]">
                  Recent public developments
                </h3>
                <div className="divide-y divide-[#E5E7EB]">
                  {result.recentDevelopments.map((dev, i) => (
                    <div key={i} className="py-3.5 first:pt-1 last:pb-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-medium text-sm text-[#0D1B2A]">{dev.headline}</p>
                        <span className="text-xs text-[#475569] tabular-nums">{dev.date}</span>
                      </div>
                      <p className="text-sm text-[#475569] mt-1">{dev.detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              {result.keyTerms.length > 0 && (
                <div className="bg-white p-6 border border-[#E5E7EB] overflow-x-auto">
                  <h3 className="font-display text-base font-medium text-[#0D1B2A] mb-3">
                    Business terminology
                  </h3>
                  <table className="w-full text-left border-collapse text-sm">
                    <tbody>
                      {result.keyTerms.map((kt, i) => (
                        <tr key={i} className="border-b border-[#E5E7EB] last:border-b-0">
                          <td className="py-2.5 pr-4 font-medium text-[#0D1B2A] w-1/3 align-top">{kt.term}</td>
                          <td className="py-2.5 text-[#475569]">{kt.explanation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="text-xs text-[#475569] bg-[#F0F2F5] p-4">
                {result.limitations}
              </p>

              <SourceList sources={result.sources} />
            </div>
          ) : (
            <div className="bg-[#F0F2F5] p-8 text-sm text-[#475569]">
              Search any company, M&A event, industry, or pair of competitors to retrieve grounded public information with source links.
            </div>
          )}
        </div>
      )}

      {tab === 'equity' && (
        <div className="space-y-6">
          <div className="bg-[#F3EDE0] p-5 text-sm text-[#0D1B2A]">
            <strong>Educational information only:</strong> This Equity Learning guide explains how ownership structures work conceptually. It is not financial, tax, or investment advice, and does not recommend securities or quote live prices.
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <nav aria-label="Equity learning topics" className="lg:col-span-4 divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
              {EQUITY_LESSONS.map((lesson) => (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => setActiveLessonId(lesson.id)}
                  className={`w-full text-left px-3 py-3 min-h-[44px] text-sm font-medium transition-colors ${
                    activeLesson.id === lesson.id
                      ? 'bg-[#0D1B2A] text-[#FAF8F3]'
                      : 'text-[#0D1B2A] hover:bg-[#F0F2F5]'
                  }`}
                >
                  {lesson.title}
                </button>
              ))}
            </nav>

            <article className="lg:col-span-8 bg-white p-6 sm:p-8 border border-[#E5E7EB] space-y-5">
              <h2 className="font-display text-2xl font-medium text-[#0D1B2A]">
                {activeLesson.title}
              </h2>
              <p className="text-[#111827] leading-relaxed">{activeLesson.summary}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                <div className="bg-[#FAF8F3] p-4 border border-[#E5E7EB] space-y-1.5">
                  <h3 className="font-display text-sm font-medium text-[#0D1B2A]">How it works</h3>
                  <p className="text-sm text-[#475569] leading-relaxed">{activeLesson.keyMechanism}</p>
                </div>
                <div className="bg-[#F0F2F5] p-4 space-y-1.5">
                  <h3 className="font-display text-sm font-medium text-[#0D1B2A]">Illustrative example</h3>
                  <p className="text-sm text-[#475569] leading-relaxed">{activeLesson.realWorldExample}</p>
                </div>
              </div>
              <div className="p-4 bg-[#FBEAED] text-sm text-[#9B1C2C] leading-relaxed">
                <strong className="font-medium">Key risk / verification check: </strong>
                {activeLesson.watchOuts}
              </div>
            </article>
          </div>
        </div>
      )}
    </div>
  );
}
