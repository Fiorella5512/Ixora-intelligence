import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookmarkSimple, ChatText } from '@phosphor-icons/react';
import type { CrossDomainBrief, GraphNode } from '../types';
import { SourceList } from './SourceList';

const DOMAIN_STYLE: Record<
  GraphNode['domain'],
  { label: string; fill: string; text: string; stroke: string }
> = {
  company: { label: 'Company', fill: '#0D1B2A', text: '#FAF8F3', stroke: '#0D1B2A' },
  industry: { label: 'Industry', fill: '#FFFFFF', text: '#0D1B2A', stroke: '#0D1B2A' },
  legal: { label: 'Legal & Regulatory', fill: '#F3EDE0', text: '#0D1B2A', stroke: '#7D5E21' },
  opportunity: { label: 'Opportunity', fill: '#E6F2EE', text: '#0E5A47', stroke: '#0E5A47' },
  person: { label: 'People & Governance', fill: '#F0F2F5', text: '#0D1B2A', stroke: '#475569' },
  topic: { label: 'Public Discourse', fill: '#FFFFFF', text: '#7D5E21', stroke: '#7D5E21' },
};

export function CrossDomainGraph({
  brief,
  onAskFio,
  onSaveBrief,
}: {
  brief: CrossDomainBrief;
  onAskFio: (context: string, prompt: string) => void;
  onSaveBrief: (brief: CrossDomainBrief) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(brief.nodes[0]?.id ?? '');

  useEffect(() => {
    setSelectedId(brief.nodes[0]?.id ?? '');
  }, [brief]);

  const selectedNode =
    brief.nodes.find((n) => n.id === selectedId) ?? brief.nodes[0] ?? null;

  const layout = useMemo(() => {
    const cx = 380;
    const cy = 230;
    const nodes = brief.nodes;
    const positions = new Map<string, { x: number; y: number }>();

    nodes.forEach((node, idx) => {
      if (idx === 0) {
        positions.set(node.id, { x: cx, y: cy });
      } else {
        const ringCount = Math.max(1, nodes.length - 1);
        const angle = ((idx - 1) / ringCount) * Math.PI * 2 - Math.PI / 2;
        const rx = 250;
        const ry = 165;
        positions.set(node.id, {
          x: Math.round(cx + Math.cos(angle) * rx),
          y: Math.round(cy + Math.sin(angle) * ry),
        });
      }
    });
    return positions;
  }, [brief.nodes]);

  const relatedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return brief.edges.filter(
      (e) => e.source === selectedNode.id || e.target === selectedNode.id
    );
  }, [brief.edges, selectedNode]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="max-w-3xl">
          <h3 className="font-display text-2xl font-medium text-[#0D1B2A]">
            {brief.topic}
          </h3>
          <p className="mt-2 text-[#475569] leading-relaxed">{brief.overview}</p>
          <p className="mt-2 text-xs text-[#475569] tabular-nums">
            {brief.retrievedAt}
            {brief.sources.length > 0 && ` · ${brief.sources.length} cited source${brief.sources.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSaveBrief(brief)}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-white text-[#0D1B2A] text-sm font-medium border border-[#D5D9DF] hover:bg-[#F0F2F5] transition-colors whitespace-nowrap"
          >
            <BookmarkSimple className="w-4 h-4 text-[#7D5E21]" weight="regular" aria-hidden="true" />
            Save brief
          </button>
          <button
            type="button"
            onClick={() =>
              onAskFio(
                `Cross-domain brief: ${brief.topic}\nOverview: ${brief.overview}\nNodes: ${brief.nodes.map((n) => `${n.label} (${n.domain}): ${n.summary}`).join('; ')}`,
                `What cross-domain implications and blind spots matter most in "${brief.topic}"?`
              )
            }
            className="group inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42] transition-colors whitespace-nowrap"
          >
            <ChatText className="w-4 h-4 text-[#D4B06A]" weight="regular" aria-hidden="true" />
            Ask FIO
            <ArrowRight className="w-4 h-4 ixora-btn-arrow" weight="regular" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Interactive SVG Map + Selected Node Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-8 bg-white border border-[#E5E7EB] p-4 sm:p-6 flex flex-col">
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#475569] mb-4">
            {Object.entries(DOMAIN_STYLE).map(([key, style]) => (
              <span key={key} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block w-2.5 h-2.5 border"
                  style={{ backgroundColor: style.fill, borderColor: style.stroke }}
                  aria-hidden="true"
                />
                {style.label}
              </span>
            ))}
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 760 460"
              className="w-full min-w-[520px] h-auto select-none"
              role="img"
              aria-label={`Interconnected research graph for ${brief.topic}`}
            >
              {brief.edges.map((edge, idx) => {
                const a = layout.get(edge.source);
                const b = layout.get(edge.target);
                if (!a || !b) return null;
                const isActive =
                  selectedNode &&
                  (edge.source === selectedNode.id || edge.target === selectedNode.id);
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;
                return (
                  <g key={`${edge.source}-${edge.target}-${idx}`}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={isActive ? '#7D5E21' : '#D5D9DF'}
                      strokeWidth={isActive ? 1.75 : 1}
                    />
                    {isActive && (
                      <g>
                        <rect
                          x={mx - Math.min(72, edge.relationship.length * 3.6 + 10)}
                          y={my - 10}
                          width={Math.min(144, edge.relationship.length * 7.2 + 20)}
                          height={20}
                          fill="#FAF8F3"
                          stroke="#D5D9DF"
                          strokeWidth="1"
                        />
                        <text
                          x={mx}
                          y={my + 4}
                          textAnchor="middle"
                          fontSize="10.5"
                          fill="#0D1B2A"
                          fontFamily="Onest, sans-serif"
                          fontWeight="500"
                        >
                          {edge.relationship}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {brief.nodes.map((node) => {
                const pos = layout.get(node.id);
                if (!pos) return null;
                const style = DOMAIN_STYLE[node.domain] ?? DOMAIN_STYLE.topic;
                const isSelected = selectedNode?.id === node.id;
                const boxW = Math.max(122, Math.min(176, node.label.length * 7.5 + 28));
                const boxH = 44;
                return (
                  <g
                    key={node.id}
                    transform={`translate(${pos.x - boxW / 2}, ${pos.y - boxH / 2})`}
                    onClick={() => setSelectedId(node.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(node.id);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isSelected}
                    aria-label={`${node.label}, ${style.label}`}
                    className="cursor-pointer focus:outline-none"
                  >
                    {isSelected && (
                      <rect
                        x={-4}
                        y={-4}
                        width={boxW + 8}
                        height={boxH + 8}
                        fill="none"
                        stroke="#7D5E21"
                        strokeWidth="1.75"
                      />
                    )}
                    <rect
                      x={0}
                      y={0}
                      width={boxW}
                      height={boxH}
                      fill={style.fill}
                      stroke={style.stroke}
                      strokeWidth={isSelected ? 1.5 : 1}
                    />
                    <text
                      x={boxW / 2}
                      y={20}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="500"
                      fill={style.text}
                      fontFamily="Onest, sans-serif"
                    >
                      {node.label}
                    </text>
                    <text
                      x={boxW / 2}
                      y={35}
                      textAnchor="middle"
                      fontSize="10"
                      fill={style.fill === '#0D1B2A' ? '#D4B06A' : '#475569'}
                      fontFamily="Onest, sans-serif"
                    >
                      {style.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <p className="text-xs text-[#475569] mt-3">
            Click any node to inspect its role, cross-domain links, and next action.
          </p>
        </div>

        <div className="xl:col-span-4 bg-[#F0F2F5] p-6 flex flex-col justify-between">
          {selectedNode ? (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-medium text-[#7D5E21] mb-1">
                  {(DOMAIN_STYLE[selectedNode.domain] ?? DOMAIN_STYLE.topic).label}
                </p>
                <h4 className="font-display text-xl font-medium text-[#0D1B2A]">
                  {selectedNode.label}
                </h4>
              </div>

              <p className="text-sm text-[#111827] leading-relaxed">
                {selectedNode.summary}
              </p>

              <div>
                <p className="text-xs font-medium text-[#0D1B2A] mb-1">
                  Why it matters
                </p>
                <p className="text-sm text-[#475569] leading-relaxed">
                  {selectedNode.whyItMatters}
                </p>
              </div>

              {relatedEdges.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-[#0D1B2A] mb-1.5">
                    Connected relationships
                  </p>
                  <ul className="space-y-1 text-sm text-[#475569]">
                    {relatedEdges.map((edge, i) => {
                      const otherId =
                        edge.source === selectedNode.id ? edge.target : edge.source;
                      const other = brief.nodes.find((n) => n.id === otherId);
                      if (!other) return null;
                      return (
                        <li key={`${otherId}-${i}`} className="flex items-center gap-1.5">
                          <ArrowRight className="w-3.5 h-3.5 text-[#7D5E21] shrink-0" weight="regular" aria-hidden="true" />
                          <button
                            type="button"
                            onClick={() => setSelectedId(other.id)}
                            className="text-left hover:text-[#0D1B2A] underline underline-offset-2"
                          >
                            {other.label}
                          </button>
                          <span className="text-xs text-[#475569]">({edge.relationship})</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="bg-white p-4 border border-[#E5E7EB]">
                <p className="text-xs font-medium text-[#0D1B2A] mb-1">
                  Recommended action
                </p>
                <p className="text-sm text-[#475569] leading-relaxed">
                  {selectedNode.suggestedAction}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#475569]">Select a node to inspect details.</p>
          )}
        </div>
      </div>

      {/* Unboxed 3-column reading ledger instead of 3 matching cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-2">
        <div className="space-y-2.5">
          <h4 className="font-display text-base font-medium text-[#0D1B2A]">
            What this means
          </h4>
          <ul className="space-y-2 text-sm text-[#475569] leading-relaxed">
            {brief.understanding.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="space-y-2.5">
          <h4 className="font-display text-base font-medium text-[#0D1B2A]">
            Research gaps and limits
          </h4>
          <ul className="space-y-2 text-sm text-[#475569] leading-relaxed">
            {brief.researchGaps.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="space-y-2.5">
          <h4 className="font-display text-base font-medium text-[#0D1B2A]">
            Suggested next steps
          </h4>
          <ul className="space-y-2 text-sm text-[#475569] leading-relaxed">
            {brief.nextSteps.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <SourceList sources={brief.sources} />
    </div>
  );
}
