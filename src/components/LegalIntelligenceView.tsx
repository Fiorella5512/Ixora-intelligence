import { useEffect, useState } from 'react';
import { ArrowUpRight, BookmarkSimple, ChatText, CircleNotch } from '@phosphor-icons/react';
import type { LegalResearchResult, ModuleKey, UserPreferences } from '../types';
import { LEGAL_FOCUS_AREAS } from '../data/referenceData';
import { readApiJson } from '../utils/api';
import { SourceList } from './SourceList';

export function LegalIntelligenceView({
  preferences,
  onSaveInsight,
  onAskFio,
}: {
  preferences: UserPreferences;
  onSaveInsight: (insight: {
    module: ModuleKey;
    title: string;
    summary: string;
    jurisdiction?: string;
    sourceUrl?: string;
    sourceTitle?: string;
    tags: string[];
  }) => void;
  onAskFio: (context: string, prompt: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [jurisdiction, setJurisdiction] = useState(
    preferences.jurisdictions[0] || 'United Kingdom'
  );
  const [jurisdictionEdited, setJurisdictionEdited] = useState(false);
  const [focusArea, setFocusArea] = useState(LEGAL_FOCUS_AREAS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<LegalResearchResult | null>(null);

  useEffect(() => {
    if (!jurisdictionEdited && preferences.jurisdictions[0]) {
      setJurisdiction(preferences.jurisdictions[0]);
    }
  }, [jurisdictionEdited, preferences.jurisdictions]);

  async function runLegalResearch(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim().length < 2 || jurisdiction.trim().length < 2) {
      setError('Specify both a legal question/development and a jurisdiction.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/ixora/legal/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: query.trim(),
          jurisdiction: jurisdiction.trim(),
          focusArea,
        }),
      });
      const json = await readApiJson<LegalResearchResult>(
        res,
        'Legal research request failed.'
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
          Legal Intelligence
        </h1>
        <p className="mt-2.5 text-[#475569] leading-relaxed">
          Research regulatory updates, legislation, and legal developments by jurisdiction. Every retrieved entry records its jurisdiction, authority, publication date, and source where confirmed. This module provides legal information—not legal advice.
        </p>
      </div>

      {/* Focus area selector buttons */}
      <div className="flex flex-wrap gap-2">
        {LEGAL_FOCUS_AREAS.map((area) => (
          <button
            key={area}
            type="button"
            onClick={() => setFocusArea(area)}
            className={`px-3.5 py-2 min-h-[44px] text-xs font-medium transition-colors whitespace-nowrap ${
              focusArea === area
                ? 'bg-[#0D1B2A] text-[#FAF8F3]'
                : 'bg-white text-[#475569] hover:text-[#0D1B2A] border border-[#D5D9DF]'
            }`}
          >
            {area}
          </button>
        ))}
      </div>

      <form onSubmit={runLegalResearch} className="bg-white p-6 border border-[#E5E7EB] space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6 space-y-1.5">
            <label htmlFor="legal-q" className="block text-sm font-medium text-[#0D1B2A]">
              Legal development, statute, or regulatory topic
            </label>
            <input
              id="legal-q"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., AI governance obligations, merger-control notification thresholds"
              className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
            />
          </div>
          <div className="md:col-span-4 space-y-1.5">
            <label htmlFor="legal-jur" className="block text-sm font-medium text-[#0D1B2A]">
              Jurisdiction
            </label>
            <input
              id="legal-jur"
              type="text"
              value={jurisdiction}
              onChange={(e) => {
                setJurisdictionEdited(true);
                setJurisdiction(e.target.value);
              }}
              placeholder="e.g., European Union, United Kingdom, Nigeria"
              className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
            />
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
          <div className="bg-white p-6 border border-[#E5E7EB] space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-medium text-[#0D1B2A]">
                  {result.query}
                </h2>
                <p className="text-xs text-[#475569] mt-1 tabular-nums">
                  {result.jurisdiction} · {result.focusArea} · Retrieved {result.retrievedAt.slice(0, 10)}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onSaveInsight({
                      module: 'legal',
                      title: `${result.query} (${result.jurisdiction})`,
                      summary: result.summary,
                      jurisdiction: result.jurisdiction,
                      sourceUrl: result.sources[0]?.url,
                      sourceTitle: result.sources[0]?.title,
                      tags: ['Legal', result.jurisdiction, result.focusArea],
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] bg-[#FAF8F3] border border-[#E5E7EB] text-xs font-medium text-[#0D1B2A] hover:bg-[#F3EDE0]"
                >
                  <BookmarkSimple className="w-3.5 h-3.5 text-[#7D5E21]" weight="regular" aria-hidden="true" />
                  Save brief
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAskFio(
                      `Legal brief (${result.jurisdiction} — ${result.focusArea}): ${result.summary}`,
                      `How does ${result.query} in ${result.jurisdiction} affect corporate strategy and compliance planning?`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] bg-[#0D1B2A] text-xs font-medium text-[#FAF8F3] hover:bg-[#162B42]"
                >
                  <ChatText className="w-3.5 h-3.5 text-[#D4B06A]" weight="regular" aria-hidden="true" />
                  Ask FIO
                </button>
              </div>
            </div>
            <p className="text-sm text-[#111827] leading-relaxed">{result.summary}</p>
          </div>

          {/* Regulatory / legal entries */}
          <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB] bg-white">
            {result.entries.map((entry, idx) => (
              <article key={idx} className="p-6 space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-medium text-[#0D1B2A]">
                    {entry.title}
                  </h3>
                  <span className="text-xs text-[#475569] tabular-nums">
                    {entry.publicationDate}
                  </span>
                </div>
                <dl className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm pt-2 border-t border-[#E5E7EB]">
                  <div>
                    <dt className="text-xs text-[#475569]">Jurisdiction</dt>
                    <dd className="text-[#0D1B2A] font-medium">{entry.jurisdiction}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#475569]">Legal authority / body</dt>
                    <dd className="text-[#0D1B2A] font-medium">{entry.authority}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#475569]">Source</dt>
                    <dd className="text-[#0D1B2A]">
                      {entry.sourceUrl && entry.sourceUrl.startsWith('http') ? (
                        <a
                          href={entry.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#7D5E21] underline underline-offset-2"
                        >
                          {entry.source}
                          <ArrowUpRight className="w-3.5 h-3.5" weight="regular" aria-hidden="true" />
                        </a>
                      ) : (
                        entry.source
                      )}
                    </dd>
                  </div>
                </dl>
                <p className="text-sm text-[#475569] leading-relaxed">{entry.implication}</p>
              </article>
            ))}
          </div>

          {result.terminology.length > 0 && (
            <div className="bg-white p-6 border border-[#E5E7EB] overflow-x-auto">
              <h3 className="font-display text-base font-medium text-[#0D1B2A] mb-3">
                Legal terminology
              </h3>
              <table className="w-full text-left border-collapse text-sm">
                <tbody>
                  {result.terminology.map((term, i) => (
                    <tr key={i} className="border-b border-[#E5E7EB] last:border-b-0">
                      <td className="py-2.5 pr-4 font-medium text-[#0D1B2A] w-1/3 align-top">{term.term}</td>
                      <td className="py-2.5 text-[#475569]">{term.definition}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="bg-[#F3EDE0] p-4 text-xs text-[#0D1B2A] leading-relaxed">
            <strong className="font-medium">Legal information notice: </strong>
            {result.disclaimer}
          </div>

          <SourceList sources={result.sources} />
        </div>
      ) : (
        <div className="bg-[#F0F2F5] p-8 text-sm text-[#475569]">
          Select a practice area and specify a jurisdiction above to retrieve sourced regulatory updates and legal research summaries.
        </div>
      )}
    </div>
  );
}
