import type {
  CrossDomainBrief,
  CarouselSlide,
  ModuleKey,
  UserPreferences,
} from '../types';

export interface EquityLesson {
  id: string;
  title: string;
  summary: string;
  keyMechanism: string;
  realWorldExample: string;
  watchOuts: string;
}

export const EQUITY_LESSONS: EquityLesson[] = [
  {
    id: 'shares',
    title: 'Shares and ownership',
    summary:
      'A share represents a fractional ownership unit in a company. Holding shares generally grants an economic claim on future dividends and residual value, and—depending on share class—voting rights on major governance decisions.',
    keyMechanism:
      'Total ownership percentage equals shares held divided by total diluted shares outstanding. Issuing new shares (dilution) reduces existing holders’ percentage unless they participate proportionally.',
    realWorldExample:
      'Founders often hold common shares with voting rights, while institutional investors may hold preferred shares with liquidation preferences defined in the company’s charter.',
    watchOuts:
      'Not all shares carry equal rights. Non-voting shares, vesting schedules, and transfer restrictions materially change what ownership means in practice.',
  },
  {
    id: 'public-private',
    title: 'Public and private companies',
    summary:
      'Private companies are owned by founders, employees, and selected investors, with limited public reporting duties. Public companies sell shares on regulated exchanges and must publish periodic audited disclosures.',
    keyMechanism:
      'Going public swaps operational privacy for access to broad capital pools and continuous market liquidity for shareholders.',
    realWorldExample:
      'A family-owned logistics operator remains private with annual private filings, while a listed telecom group files quarterly or semi-annual financial reports with a securities regulator.',
    watchOuts:
      'Private equity stakes are usually illiquid for years; you cannot simply sell them on an exchange whenever you need cash.',
  },
  {
    id: 'exchanges',
    title: 'Stock exchanges',
    summary:
      'Stock exchanges are regulated marketplaces where buyers and sellers trade listed securities under standardized settlement, transparency, and listing rules.',
    keyMechanism:
      'Exchanges do not set company prices directly; they operate order books that match bids and offers from licensed brokers and market participants.',
    realWorldExample:
      'Major regulated venues include the London Stock Exchange, New York Stock Exchange, Nasdaq, Euronext, Tokyo Stock Exchange, and Nigerian Exchange Group.',
    watchOuts:
      'Retail investors normally access exchanges through regulated brokers—always verify broker licensing with the relevant national regulator.',
  },
  {
    id: 'ipo',
    title: 'Initial public offerings',
    summary:
      'An Initial Public Offering (IPO) is the process by which a private company offers its shares to the public for the first time and lists on a stock exchange.',
    keyMechanism:
      'Investment banks underwrite the offering, regulators review the prospectus (which discloses risks, business model, and historical accounts), and shares begin secondary trading after listing.',
    realWorldExample:
      'A mature software firm may pursue an IPO to fund international expansion and allow early backers and employees to eventually liquidate holdings after lock-up periods expire.',
    watchOuts:
      'IPO prices can be volatile once trading starts. Reading the risk-factors section of the official prospectus matters more than headline commentary.',
  },
  {
    id: 'vc',
    title: 'Venture capital',
    summary:
      'Venture capital (VC) funds pool capital from institutional backers (pensions, endowments, sovereign funds) to invest in early-stage, high-growth private companies in exchange for equity.',
    keyMechanism:
      'Investments occur in staged rounds (Seed, Series A, B, C) tied to growth milestones, with negotiated governance rights such as board seats and protective provisions.',
    realWorldExample:
      'A Series A VC fund leads an equity round so a payments startup can build regulatory compliance across two new markets.',
    watchOuts:
      'Many venture-backed companies fail to return capital; VC portfolios rely on a small minority of outsized outcomes to offset losses.',
  },
  {
    id: 'angel',
    title: 'Angel investment',
    summary:
      'Angel investors are individuals who invest personal capital into very early-stage companies—often before institutional venture firms participate.',
    keyMechanism:
      'Deals frequently use simple convertible instruments (such as a SAFE or convertible note) that convert into priced shares during a later financing round.',
    realWorldExample:
      'An experienced operator invests personal savings into a former colleague’s B2B tool and provides early customer introductions.',
    watchOuts:
      'Direct early-stage investing carries high capital-loss risk and long holding horizons. Jurisdictions often impose investor-qualification rules.',
  },
  {
    id: 'esop',
    title: 'Employee stock options',
    summary:
      'Employee stock options grant the right—not the obligation—to buy company shares at a fixed exercise (strike) price after meeting a vesting schedule.',
    keyMechanism:
      'A typical schedule spans four years with a one-year cliff: you earn zero options if you leave before 12 months, then vest monthly or quarterly thereafter.',
    realWorldExample:
      'If your strike price is lower than the value of the shares when a liquidity event occurs, the spread represents gross pre-tax gain.',
    watchOuts:
      'Watch post-termination exercise windows (often 90 days), potential tax bills at exercise, and whether the company actually has a realistic path to liquidity.',
  },
  {
    id: 'routes',
    title: 'Legitimate routes to equity ownership',
    summary:
      'Equity ownership can be acquired legally through founding a company, earning vested employee equity, purchasing listed shares/ETFs via a licensed broker, participating in regulated crowdfunding, or investing as a qualified angel/LP.',
    keyMechanism:
      'Every legitimate route includes written legal documentation (cap table entry, share certificate, brokerage statement, or executed subscription agreement) backed by clear regulatory oversight.',
    realWorldExample:
      'Many individuals begin with broad, low-cost regulated index funds or employer equity programmes rather than concentrated private bets.',
    watchOuts:
      'Be wary of guaranteed returns, unregistered WhatsApp/social-media “private share offers,” or pressure to send funds to personal bank accounts.',
  },
];

export const LEGAL_FOCUS_AREAS = [
  'Corporate and commercial law',
  'Intellectual property',
  'Securities and investment regulation',
  'Maritime law',
  'International trade',
  'Competition law',
  'Corporate governance',
  'Technology regulation',
];

export const OPPORTUNITY_CATEGORIES = [
  'Job',
  'Internship',
  'Scholarship',
  'Fellowship',
  'Graduate Programme',
  'Competition',
  'Professional Development',
  'Business Opportunity',
] as const;

export const DEFAULT_PREFERENCES: UserPreferences = {
  displayName: 'Researcher',
  role: 'Cross-domain analyst',
  bioSummary: '',
  voiceSample:
    'Direct, analytical, plain-English. Short sentences when making a point, no buzzwords, concrete examples over abstractions.',
  interests: [
    'Corporate M&A',
    'Technology regulation',
    'Global trade',
    'Emerging careers',
  ],
  priorityModules: ['business', 'legal', 'opportunity', 'social'],
  jurisdictions: ['United Kingdom', 'European Union', 'United States', 'Nigeria'],
};

export const MODULE_LABELS: Record<ModuleKey, string> = {
  research: 'Cross-Domain Research',
  social: 'Social Intelligence',
  opportunity: 'Opportunity Intelligence',
  business: 'Business Intelligence',
  legal: 'Legal Intelligence',
  fio: 'FIO Research Assistant',
  content: 'Content Studio',
};

// Conceptual cross-domain framework illustration shown before a user runs a live grounded query
export const SAMPLE_CONCEPT_BRIEF: CrossDomainBrief = {
  topic: 'Cross-border corporate acquisition (Framework example)',
  overview:
    'This illustrative map shows how IXORA connects a single corporate development across industries, regulation, employment, and public discourse. Run any live query above to retrieve real, Google Search-grounded intelligence with clickable source links.',
  understanding: [
    'A corporate acquisition reshapes more than ownership: it triggers merger-control filings, post-deal integration hiring, vendor contract reviews, and shifts in public narrative.',
    'Reading business, legal, and talent developments side by side exposes opportunities and risks that isolated news feeds miss.',
  ],
  nodes: [
    {
      id: 'n1',
      label: 'Acquiring Group',
      domain: 'company',
      summary: 'Strategic buyer pursuing market entry, capability acquisition, or scale efficiencies.',
      whyItMatters: 'Post-close integration priorities usually dictate budget allocation and leadership hiring for 12–24 months.',
      suggestedAction: 'Research recent public filings and announced integration timelines in Business Intelligence.',
    },
    {
      id: 'n2',
      label: 'Target Company',
      domain: 'company',
      summary: 'Acquired firm bringing IP, distribution channels, customer relationships, or regulated licenses.',
      whyItMatters: 'Key customer contracts may contain change-of-control clauses that require formal consent.',
      suggestedAction: 'Map overlapping products and customer segments against competing firms.',
    },
    {
      id: 'n3',
      label: 'Competition Authority',
      domain: 'legal',
      summary: 'National or regional regulator reviewing whether the combination reduces market competition.',
      whyItMatters: 'Merger-control clearance can impose structural remedies, behavioral commitments, or block closure.',
      suggestedAction: 'Check relevant jurisdictions (UK CMA, EU Commission, FTC/DOJ, FCCPC) in Legal Intelligence.',
    },
    {
      id: 'n4',
      label: 'Industry Value Chain',
      domain: 'industry',
      summary: 'Suppliers, partners, and competitors affected by consolidation and shifting pricing leverage.',
      whyItMatters: 'Rivals often accelerate product launches or talent outreach while the merged entity integrates.',
      suggestedAction: 'Compare market positioning and competitor responses across the sector.',
    },
    {
      id: 'n5',
      label: 'Integration Roles',
      domain: 'opportunity',
      summary: 'Roles across legal compliance, corporate finance, product alignment, and operations that frequently arise around M&A.',
      whyItMatters: 'Cross-functional fluency (law + commercial strategy) stands out during transitions.',
      suggestedAction: 'Search verified, live openings in Opportunity Intelligence rather than assuming hiring plans.',
    },
    {
      id: 'n6',
      label: 'Stakeholder Narrative',
      domain: 'topic',
      summary: 'How employees, customers, analysts, and regulators frame the transaction in public discourse.',
      whyItMatters: 'Well-informed, jurisdiction-accurate commentary helps practitioners build credible public visibility.',
      suggestedAction: 'Draft a clear explanatory briefing in Content Studio preserving your own voice.',
    },
    {
      id: 'n7',
      label: 'Corporate Governance',
      domain: 'person',
      summary: 'Boards, executive sponsors, and fiduciary advisers overseeing valuation and integration accountability.',
      whyItMatters: 'Governance disclosures clarify who holds decision authority after close.',
      suggestedAction: 'Ask FIO to compare public statements with regulatory review criteria.',
    },
  ],
  edges: [
    { source: 'n1', target: 'n2', relationship: 'acquires control' },
    { source: 'n1', target: 'n3', relationship: 'files for clearance' },
    { source: 'n2', target: 'n3', relationship: 'subject to review' },
    { source: 'n1', target: 'n4', relationship: 'reshapes sector' },
    { source: 'n2', target: 'n5', relationship: 'integration demand' },
    { source: 'n3', target: 'n6', relationship: 'drives public debate' },
    { source: 'n7', target: 'n1', relationship: 'board oversight' },
    { source: 'n4', target: 'n6', relationship: 'peer commentary' },
  ],
  researchGaps: [
    'This is an illustrative structural map — no specific live transaction is cited here.',
    'Enter a real company acquisition, law, or sector event above to run live Google Search-grounded research.',
  ],
  nextSteps: [
    'Type a real corporate acquisition or regulatory development in the research bar above.',
    'Save completed dossiers to Saved Insights so IXORA learns your priorities.',
    'Open FIO to turn any node into follow-up questions or a cross-domain briefing.',
  ],
  sources: [],
  retrievedAt: 'Structural framework — run a live query to retrieve dated sources',
};

export const INITIAL_CAROUSEL_SLIDES: CarouselSlide[] = [
  {
    id: 'slide-1',
    kind: 'hook',
    bigValue: '1 deal',
    headline: 'Changes four domains at once.',
    body: 'Most news feeds keep business, law, jobs, and public debate in separate boxes. Reading them together changes what you notice first.',
    bgHex: '#0D1B2A',
    textHex: '#FAF8F3',
    accentHex: '#D4B06A',
    handle: '@yourhandle',
  },
  {
    id: 'slide-2',
    kind: 'point',
    bigValue: 'Business',
    headline: 'Follow the balance sheet logic.',
    body: 'Ask what capability, distribution channel, or market license actually motivated the move—not just the headline figure.',
    bgHex: '#FAF8F3',
    textHex: '#0D1B2A',
    accentHex: '#7D5E21',
    handle: '@yourhandle',
  },
  {
    id: 'slide-3',
    kind: 'comparison',
    bigValue: 'Law',
    headline: 'Announcements are not clearances.',
    body: 'Merger control, sector licenses, and cross-border data rules decide the real timeline—and often reshape the final deal.',
    bgHex: '#F0F2F5',
    textHex: '#0D1B2A',
    accentHex: '#7D5E21',
    handle: '@yourhandle',
  },
  {
    id: 'slide-4',
    kind: 'close',
    bigValue: 'Action',
    headline: 'Connect the signal before you post.',
    body: 'One grounded insight that links industry reality to practical consequences always reads sharper than a summary of a press release.',
    bgHex: '#0D1B2A',
    textHex: '#FAF8F3',
    accentHex: '#D4B06A',
    handle: '@yourhandle',
  },
];

export const INTEREST_SUGGESTIONS = [
  'Corporate M&A',
  'Technology regulation',
  'International trade',
  'Maritime law',
  'Intellectual property',
  'Competition law',
  'Corporate governance',
  'Securities regulation',
  'Venture capital & equity',
  'Emerging careers',
  'Public policy',
  'Energy transition',
];
