export function IxoraBrand({
  tone = 'light',
  showTagline = false,
}: {
  tone?: 'light' | 'dark';
  showTagline?: boolean;
}) {
  const isLight = tone === 'light';
  const stroke = isLight ? '#FAF8F3' : '#0D1B2A';
  const accent = isLight ? '#D4B06A' : '#7D5E21';
  const textClass = isLight ? 'text-[#FAF8F3]' : 'text-[#0D1B2A]';
  const subClass = isLight ? 'text-[#B5C1CF]' : 'text-[#475569]';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="24"
        height="24"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="24" height="24" stroke={stroke} strokeWidth="1.5" />
        <line x1="14" y1="5.5" x2="14" y2="22.5" stroke={stroke} strokeWidth="1.25" />
        <line x1="5.5" y1="14" x2="22.5" y2="14" stroke={stroke} strokeWidth="1.25" />
        <rect x="11" y="11" width="6" height="6" transform="rotate(45 14 14)" fill={accent} />
      </svg>
      <span className="flex flex-col leading-none">
        <span className={`font-display text-lg font-medium tracking-[0.08em] whitespace-nowrap ${textClass}`}>
          IXORA
        </span>
        {showTagline && (
          <span className={`text-[11px] font-normal tracking-normal mt-1 whitespace-nowrap ${subClass}`}>
            Intelligence. Visibility. Opportunities.
          </span>
        )}
      </span>
    </span>
  );
}
