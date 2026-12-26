import { ArrowUpRight } from '@phosphor-icons/react';
import type { GroundedSource } from '../types';

export function SourceList({
  sources,
  heading = 'Retrieved sources',
}: {
  sources: GroundedSource[];
  heading?: string;
}) {
  if (!sources || sources.length === 0) return null;

  return (
    <div className="pt-5">
      <h4 className="font-display text-sm font-medium text-[#0D1B2A] mb-2">
        {heading}
      </h4>
      <ul className="divide-y divide-[#E5E7EB]">
        {sources.map((src) => (
          <li key={src.url} className="py-2.5 text-sm flex flex-col gap-0.5">
            <a
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#7D5E21] hover:text-[#0D1B2A] underline underline-offset-4 transition-colors break-words w-fit"
            >
              <span>{src.title}</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" weight="regular" aria-hidden="true" />
            </a>
            {(src.dataProvider || src.retrievalDate || src.jurisdiction || src.publicationDate) && (
              <p className="text-xs text-[#475569] tabular-nums">
                {[
                  src.dataProvider ? `Provider: ${src.dataProvider}` : null,
                  src.publicationDate ? `Published ${src.publicationDate}` : null,
                  src.retrievalDate ? `Retrieved ${src.retrievalDate}` : null,
                  src.jurisdiction ? src.jurisdiction : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
