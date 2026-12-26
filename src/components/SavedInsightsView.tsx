import { useState } from 'react';
import { ArrowUpRight, ThumbsDown, ThumbsUp, Trash } from '@phosphor-icons/react';
import type { ModuleKey, SavedInsight } from '../types';
import { MODULE_LABELS } from '../data/referenceData';

export function SavedInsightsView({
  insights,
  recentTopics,
  onFeedback,
  onDelete,
  onAskFio,
}: {
  insights: SavedInsight[];
  recentTopics: string[];
  onFeedback: (insight: SavedInsight, value: 'helpful' | 'not_relevant') => void;
  onDelete: (insight: SavedInsight) => void;
  onAskFio: (context: string, prompt: string) => void;
}) {
  const [view, setView] = useState<'insights' | 'history'>('insights');
  const [filter, setFilter] = useState<'all' | ModuleKey>('all');

  const visible =
    filter === 'all' ? insights : insights.filter((i) => i.module === filter);

  return (
    <div className="space-y-8">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#0D1B2A]">
          Saved Insights
        </h1>
        <p className="mt-2.5 text-[#475569] leading-relaxed">
          Your saved reports, briefs, saved searches, and research history. Rate items as helpful or not relevant so IXORA sharpens future briefings and FIO context.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 p-1 bg-[#F0F2F5] w-fit">
        <button
          type="button"
          onClick={() => setView('insights')}
          className={`px-4 py-2 min-h-[44px] text-sm font-medium transition-colors whitespace-nowrap ${
            view === 'insights' ? 'bg-[#0D1B2A] text-[#FAF8F3]' : 'text-[#475569] hover:text-[#0D1B2A]'
          }`}
        >
          Saved Reports & Insights ({insights.length})
        </button>
        <button
          type="button"
          onClick={() => setView('history')}
          className={`px-4 py-2 min-h-[44px] text-sm font-medium transition-colors whitespace-nowrap ${
            view === 'history' ? 'bg-[#0D1B2A] text-[#FAF8F3]' : 'text-[#475569] hover:text-[#0D1B2A]'
          }`}
        >
          Research History ({recentTopics.length})
        </button>
      </div>

      {view === 'insights' && (
        <>
          <div className="flex flex-wrap gap-1.5 p-1 bg-[#F0F2F5] w-fit">
            {(['all', 'research', 'social', 'opportunity', 'business', 'legal', 'content', 'fio'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3.5 py-2 min-h-[44px] text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === key
                    ? 'bg-[#0D1B2A] text-[#FAF8F3]'
                    : 'text-[#475569] hover:text-[#0D1B2A]'
                }`}
              >
                {key === 'all' ? 'All' : MODULE_LABELS[key]}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <div className="bg-[#F0F2F5] p-8 text-sm text-[#475569]">
              No saved insights in this category yet. Save any cross-domain brief, legal research note, business dossier, social briefing, or FIO reply to keep it here.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB] bg-white">
              {visible.map((item, idx) => (
                <article key={item.id ?? idx} className="p-6 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-medium text-[#0D1B2A]">
                        {item.title}
                      </h2>
                      <p className="text-xs text-[#475569] mt-0.5">
                        {MODULE_LABELS[item.module]}
                        {item.jurisdiction ? ` · ${item.jurisdiction}` : ''}
                        {item.tags.length > 0 ? ` · ${item.tags.join(', ')}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onFeedback(item, 'helpful')}
                        aria-label="Mark helpful"
                        aria-pressed={item.feedback === 'helpful'}
                        className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center border transition-colors ${
                          item.feedback === 'helpful'
                            ? 'bg-[#E6F2EE] border-[#0E5A47]/20 text-[#0E5A47]'
                            : 'bg-[#FAF8F3] border-[#E5E7EB] text-[#475569] hover:text-[#0D1B2A]'
                        }`}
                      >
                        <ThumbsUp className="w-4 h-4" weight="regular" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onFeedback(item, 'not_relevant')}
                        aria-label="Mark not relevant"
                        aria-pressed={item.feedback === 'not_relevant'}
                        className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center border transition-colors ${
                          item.feedback === 'not_relevant'
                            ? 'bg-[#FBEAED] border-[#9B1C2C]/20 text-[#9B1C2C]'
                            : 'bg-[#FAF8F3] border-[#E5E7EB] text-[#475569] hover:text-[#0D1B2A]'
                        }`}
                      >
                        <ThumbsDown className="w-4 h-4" weight="regular" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item)}
                        aria-label="Delete saved insight"
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-[#FAF8F3] border border-[#E5E7EB] text-[#9B1C2C] hover:bg-[#FBEAED] transition-colors"
                      >
                        <Trash className="w-4 h-4" weight="regular" />
                      </button>
                    </div>
                  </div>

                  <p className="text-sm text-[#111827] leading-relaxed">{item.summary}</p>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onAskFio(
                          `Saved insight (${MODULE_LABELS[item.module]}): ${item.title}\n${item.summary}`,
                          `What related developments or next actions should I investigate after "${item.title}"?`
                        )
                      }
                      className="text-xs font-medium text-[#7D5E21] hover:text-[#0D1B2A] min-h-[44px]"
                    >
                      Follow up with FIO
                    </button>
                    {item.sourceUrl && item.sourceUrl.startsWith('http') && (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#475569] hover:text-[#0D1B2A] underline underline-offset-2 min-h-[44px]"
                      >
                        {item.sourceTitle || 'Open source'}
                        <ArrowUpRight className="w-3 h-3" weight="regular" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {view === 'history' && (
        recentTopics.length === 0 ? (
          <div className="bg-[#F0F2F5] p-8 text-sm text-[#475569]">
            Topics you map in Overview or research across domains will appear here as your session research history.
          </div>
        ) : (
          <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
            {recentTopics.map((topic) => (
              <div
                key={topic}
                className="py-4 px-2 flex flex-wrap items-center justify-between gap-3"
              >
                <span className="text-sm font-medium text-[#0D1B2A]">{topic}</span>
                <button
                  type="button"
                  onClick={() =>
                    onAskFio(
                      `Previously researched topic: ${topic}`,
                      `What are the latest verified developments and unanswered questions around "${topic}"?`
                    )
                  }
                  className="text-xs font-medium text-[#7D5E21] hover:text-[#0D1B2A] min-h-[44px]"
                >
                  Re-examine with FIO
                </button>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}
