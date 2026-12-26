import { useState } from 'react';
import { ArrowUpRight, BookmarkSimple, CircleNotch, PaperPlaneRight, X } from '@phosphor-icons/react';
import type { FioStructuredReply, ModuleKey } from '../types';
import { ApiError, readApiJson } from '../utils/api';
import { SourceList } from './SourceList';

interface FioPanelProps {
  activeModule: ModuleKey;
  initialPrompt?: string;
  contextText?: string;
  interests: string[];
  onSaveInsight: (insight: {
    module: ModuleKey;
    title: string;
    summary: string;
    sourceUrl?: string;
    sourceTitle?: string;
    tags: string[];
  }) => void;
  history: FioStructuredReply[];
  onAddReply: (reply: FioStructuredReply) => void;
  onClearHistory?: () => void;
  isDrawer?: boolean;
  onClose?: () => void;
}

export function FioAssistantPanel({
  activeModule,
  initialPrompt = '',
  contextText = '',
  interests,
  onSaveInsight,
  history,
  onAddReply,
  onClearHistory,
  isDrawer = false,
  onClose,
}: FioPanelProps) {
  const [question, setQuestion] = useState(initialPrompt);
  const [mode, setMode] = useState<'grounded' | 'mindcase' | 'conceptual'>('mindcase');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [groundingQuotaHit, setGroundingQuotaHit] = useState(false);
  const [lastFailedQuestion, setLastFailedQuestion] = useState('');

  async function askFio(
    overrideQuestion?: string,
    overrideMode?: 'grounded' | 'mindcase' | 'conceptual'
  ) {
    const q = (overrideQuestion ?? question).trim();
    const activeMode = overrideMode ?? mode;
    if (q.length < 2) {
      setError('Write a research question first.');
      return;
    }
    setError('');
    setGroundingQuotaHit(false);
    setLastFailedQuestion('');
    setLoading(true);
    try {
      const conversationHistory = history
        .slice(0, 4)
        .reverse()
        .map((turn) => ({
          question: turn.question.slice(0, 600),
          analysis: turn.analysis.slice(0, 1200),
        }));

      const res = await fetch('/api/ixora/fio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          activeModule,
          workspaceContext: contextText,
          interests,
          mode: activeMode,
          conversationHistory,
        }),
      });
      const json = await readApiJson<FioStructuredReply>(
        res,
        'Could not reach FIO right now.'
      );
      onAddReply(json);
      setQuestion('');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'GROUNDING_QUOTA_429') {
        setGroundingQuotaHit(true);
        setLastFailedQuestion(q);
      }
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`flex flex-col ${isDrawer ? 'h-full' : 'space-y-8'}`}>
      {isDrawer && (
        <div className="flex items-center justify-between px-6 py-4 bg-[#0D1B2A] text-[#FAF8F3] shrink-0">
          <div>
            <h2 className="font-display text-lg font-medium text-[#FAF8F3]">
              FIO Research Assistant
            </h2>
            <p className="text-xs text-[#B5C1CF]">
              Separates verified sources from AI analysis
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close FIO assistant"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#FAF8F3] hover:text-[#D4B06A] transition-colors"
            >
              <X className="w-5 h-5" weight="regular" />
            </button>
          )}
        </div>
      )}

      <div className={isDrawer ? 'flex-1 overflow-y-auto px-6 py-6 space-y-6' : 'space-y-6'}>
        {!isDrawer && (
          <div className="max-w-3xl">
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#0D1B2A]">
              Ask FIO to connect the facts.
            </h1>
            <p className="mt-3 text-[#475569] leading-relaxed">
              FIO retrieves public sources where available, separates verified facts from AI analysis, flags gaps, and maps implications across business, law, careers, and public discourse.
            </p>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            askFio();
          }}
          className="bg-white p-5 border border-[#E5E7EB] space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={isDrawer ? 'fio-drawer-input' : 'fio-main-input'}
              className="block text-sm font-medium text-[#0D1B2A]"
            >
              Research question
            </label>
            <div className="flex flex-wrap gap-1 p-0.5 bg-[#F0F2F5]" role="group" aria-label="Research mode">
              <button
                type="button"
                onClick={() => setMode('mindcase')}
                className={`px-2.5 py-1 text-xs font-medium transition-colors min-h-[32px] whitespace-nowrap ${
                  mode === 'mindcase' ? 'bg-[#0D1B2A] text-[#FAF8F3]' : 'text-[#475569] hover:text-[#0D1B2A]'
                }`}
              >
                Mindcase web
              </button>
              <button
                type="button"
                onClick={() => setMode('grounded')}
                className={`px-2.5 py-1 text-xs font-medium transition-colors min-h-[32px] whitespace-nowrap ${
                  mode === 'grounded' ? 'bg-[#0D1B2A] text-[#FAF8F3]' : 'text-[#475569] hover:text-[#0D1B2A]'
                }`}
              >
                Google search
              </button>
              <button
                type="button"
                onClick={() => setMode('conceptual')}
                className={`px-2.5 py-1 text-xs font-medium transition-colors min-h-[32px] whitespace-nowrap ${
                  mode === 'conceptual' ? 'bg-[#0D1B2A] text-[#FAF8F3]' : 'text-[#475569] hover:text-[#0D1B2A]'
                }`}
              >
                Conceptual
              </button>
            </div>
          </div>
          <textarea
            id={isDrawer ? 'fio-drawer-input' : 'fio-main-input'}
            rows={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Compare regulatory implications across jurisdictions, identify gaps in a deal announcement, or refine a research question..."
            className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D5D9DF] text-[#111827] text-sm placeholder:text-[#475569]/70 focus:border-[#0D1B2A] resize-y"
          />
          {contextText && (
            <p className="text-xs text-[#475569]">
              Active workspace context is attached to this question.
            </p>
          )}
          {error && (
            <div role="alert" className="space-y-2.5">
              <p className="text-sm text-[#9B1C2C]">{error}</p>
              {groundingQuotaHit && lastFailedQuestion && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setMode('mindcase');
                      askFio(lastFailedQuestion, 'mindcase');
                    }}
                    className="px-3.5 py-2 min-h-[40px] bg-[#0D1B2A] text-[#FAF8F3] text-xs font-medium hover:bg-[#162B42] transition-colors"
                  >
                    Search with Mindcase instead
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setMode('conceptual');
                      askFio(lastFailedQuestion, 'conceptual');
                    }}
                    className="px-3.5 py-2 min-h-[40px] bg-[#F3EDE0] text-[#0D1B2A] text-xs font-medium hover:bg-[#E7DEC8] transition-colors"
                  >
                    Answer conceptually instead
                  </button>
                </div>
              )}
            </div>
          )}
          <p className="text-xs text-[#475569]">
            {mode === 'mindcase'
              ? 'Mindcase web fetches external news/search rows via Mindcase and synthesizes them with Gemini (no Google Search grounding quota needed).'
              : mode === 'conceptual'
                ? 'Conceptual mode responds quickly with frameworks and primary sources to verify, without live web search.'
                : 'Google search uses Gemini Google Search grounding and requires search grounding quota on the configured key.'}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#475569]">
              Never fabricates citations or legal/financial advice.
            </span>
            <button
              type="submit"
              disabled={loading}
              className="group inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42] disabled:opacity-60 transition-colors"
            >
              {loading ? (
                <>
                  <CircleNotch className="w-4 h-4 animate-spin" weight="regular" aria-hidden="true" />
                  Researching...
                </>
              ) : (
                <>
                  <PaperPlaneRight className="w-4 h-4 text-[#D4B06A] ixora-btn-arrow" weight="regular" aria-hidden="true" />
                  Ask FIO
                </>
              )}
            </button>
          </div>
        </form>

        {/* Suggested starter prompts when empty */}
        {history.length === 0 && (
          <div className="space-y-3">
            <p className="text-sm font-medium text-[#0D1B2A]">
              Try a cross-domain question
            </p>
            <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
              {[
                'How does EU competition regulation differ from UK CMA merger review on technology acquisitions?',
                'What legal and commercial frameworks matter when evaluating cross-border maritime trade risk?',
                'Help me formulate sharper research questions before analysing a public company’s expansion.',
                'What skills bridge corporate governance and technology regulation roles?',
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => askFio(prompt)}
                  disabled={loading}
                  className="group w-full text-left py-4 px-2 hover:bg-[#F3EDE0]/60 text-sm text-[#0D1B2A] transition-colors flex items-start justify-between gap-4 min-h-[44px]"
                >
                  <span>{prompt}</span>
                  <ArrowUpRight className="w-4 h-4 text-[#7D5E21] shrink-0 mt-0.5 ixora-btn-arrow" weight="regular" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Structured Replies */}
        {history.length > 0 && onClearHistory && (
          <div className="flex items-center justify-between text-xs text-[#475569]">
            <span>{history.length} recent FIO response{history.length === 1 ? '' : 's'}</span>
            <button
              type="button"
              onClick={onClearHistory}
              className="text-[#7D5E21] hover:text-[#0D1B2A] font-medium min-h-[36px] px-2"
            >
              Clear history
            </button>
          </div>
        )}
        <div className="space-y-6">
          {history.map((reply, idx) => (
            <article
              key={`${reply.retrievedAt}-${idx}`}
              className="bg-white p-6 border border-[#E5E7EB] space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-medium text-[#0D1B2A]">
                    {reply.question}
                  </h3>
                  <p className="text-xs text-[#475569] mt-1 tabular-nums">
                    {reply.mode === 'conceptual'
                      ? `Conceptual mode (no live web search) · ${reply.retrievedAt.slice(0, 10)}`
                      : reply.mode === 'mindcase'
                        ? `Mindcase live search · ${reply.retrievedAt.slice(0, 10)} · ${reply.sources.length} source${reply.sources.length === 1 ? '' : 's'}`
                        : `Retrieved ${reply.retrievedAt.slice(0, 10)} · ${reply.sources.length} web source${reply.sources.length === 1 ? '' : 's'}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSaveInsight({
                      module: 'fio',
                      title: reply.question,
                      summary: reply.analysis,
                      sourceUrl: reply.sources[0]?.url,
                      sourceTitle: reply.sources[0]?.title,
                      tags: ['FIO', activeModule],
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] bg-[#FAF8F3] border border-[#E5E7EB] text-[#0D1B2A] text-xs font-medium hover:bg-[#F3EDE0] transition-colors shrink-0"
                >
                  <BookmarkSimple className="w-3.5 h-3.5 text-[#7D5E21]" weight="regular" aria-hidden="true" />
                  Save answer
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-[#FAF8F3] p-4 space-y-2 border border-[#E5E7EB]">
                  <h4 className="font-display text-sm font-medium text-[#0D1B2A]">
                    Verified facts & retrieved information
                  </h4>
                  {reply.verifiedFacts.length > 0 ? (
                    <ul className="space-y-1.5 text-sm text-[#111827] leading-relaxed">
                      {reply.verifiedFacts.map((fact, i) => (
                        <li key={i}>{fact}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-[#475569]">
                      {reply.mode === 'conceptual'
                        ? 'Conceptual mode was used without live web search. Verify current figures, news, and primary sources independently.'
                        : 'No external facts were confirmed for this prompt; treat the analysis below as conceptual framing only.'}
                    </p>
                  )}
                </div>

                <div className="bg-[#F0F2F5] p-4 space-y-2">
                  <h4 className="font-display text-sm font-medium text-[#0D1B2A]">
                    AI-generated analysis
                  </h4>
                  <p className="text-sm text-[#111827] leading-relaxed">
                    {reply.analysis}
                  </p>
                </div>
              </div>

              {reply.crossDomainConnections.length > 0 && (
                <div>
                  <h4 className="font-display text-sm font-medium text-[#0D1B2A] mb-2">
                    Connections across IXORA modules
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 border-t border-[#E5E7EB] pt-3">
                    {reply.crossDomainConnections.map((conn, i) => (
                      <div key={i} className="space-y-0.5">
                        <p className="text-xs font-medium text-[#7D5E21]">{conn.domain}</p>
                        <p className="text-sm text-[#111827]">{conn.connection}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
                <div>
                  <h4 className="font-display text-sm font-medium text-[#0D1B2A] mb-1.5">
                    Research gaps to verify
                  </h4>
                  <ul className="space-y-1 text-sm text-[#475569]">
                    {reply.researchGaps.map((gap, i) => (
                      <li key={i}>{gap}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-display text-sm font-medium text-[#0D1B2A] mb-1.5">
                    Suggested next steps
                  </h4>
                  <ul className="space-y-1 text-sm text-[#475569]">
                    {reply.nextSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {reply.betterQuestions.length > 0 && (
                <div className="pt-2">
                  <h4 className="font-display text-sm font-medium text-[#0D1B2A] mb-2">
                    Sharper follow-up questions
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {reply.betterQuestions.map((bq, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => askFio(bq)}
                        className="text-left px-3 py-2 min-h-[44px] bg-[#F3EDE0] text-[#0D1B2A] text-xs font-medium hover:bg-[#E7DEC8] transition-colors"
                      >
                        {bq}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <SourceList sources={reply.sources} />

              <p className="text-xs text-[#475569] pt-2">
                {reply.disclaimer}
              </p>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
