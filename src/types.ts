export type NavSection =
  | 'overview'
  | 'social'
  | 'opportunity'
  | 'business'
  | 'legal'
  | 'assistant'
  | 'studio'
  | 'saved'
  | 'notifications'
  | 'settings';

export type ModuleKey =
  | 'research'
  | 'social'
  | 'opportunity'
  | 'business'
  | 'legal'
  | 'fio'
  | 'content';

export interface GroundedSource {
  url: string;
  title: string;
  publicationDate?: string;
  retrievalDate?: string;
  jurisdiction?: string;
  dataProvider?: string;
}

export interface ProviderStatus {
  id: string;
  name: string;
  role: string;
  configured: boolean;
  note: string;
}

export interface NotificationPrefs {
  opportunityDeadlines: boolean;
  researchBriefings: boolean;
  regulatoryUpdates: boolean;
}

export interface GraphNode {
  id: string;
  label: string;
  domain: 'company' | 'industry' | 'opportunity' | 'legal' | 'person' | 'topic';
  summary: string;
  whyItMatters: string;
  suggestedAction: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  relationship: string;
}

export interface CrossDomainBrief {
  topic: string;
  overview: string;
  understanding: string[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  researchGaps: string[];
  nextSteps: string[];
  sources: GroundedSource[];
  retrievedAt: string;
}

export type OpportunityCategory =
  | 'Job'
  | 'Internship'
  | 'Scholarship'
  | 'Fellowship'
  | 'Graduate Programme'
  | 'Competition'
  | 'Professional Development'
  | 'Business Opportunity';

export type WorkMode = 'Remote' | 'Hybrid' | 'Onsite' | 'Not specified';

export type ApplicationStage =
  | 'Saved'
  | 'Drafting'
  | 'Applied'
  | 'Interview'
  | 'Offer'
  | 'Archived';

export interface OpportunityRecord {
  id?: string;
  title: string;
  organisation: string;
  category: OpportunityCategory;
  location: string;
  workMode: WorkMode;
  eligibility: string;
  deadline: string;
  applicationLink: string;
  source: string;
  dateVerified: string;
  stage?: ApplicationStage;
  notes?: string;
  ownerId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OpportunityFitResult {
  meets: string[];
  missing: string[];
  evidenceToProvide: string[];
  improvements: string[];
  disclaimer: string;
}

export interface ApplicationKitResult {
  cvBullets: string[];
  coverLetter: string;
  interviewQuestions: Array<{ question: string; focus: string; framework: string }>;
  caveat: string;
}

export interface SocialTrendItem {
  topic: string;
  conversationSummary: string;
  whyItMatters: string;
  contentAngle: string;
  audience: string;
  sourceUrl?: string;
  sourceTitle?: string;
}

export interface VocabularyResult {
  topic: string;
  terminology: Array<{ term: string; definition: string }>;
  keywords: string[];
  searchIntentPhrases: string[];
  emergingExpressions: string[];
  relatedQuestions: string[];
  audienceLanguage: Array<{ audience: string; phrasing: string }>;
  sources: GroundedSource[];
}

export interface ProfileReviewResult {
  strengths: string[];
  positioningGaps: string[];
  headlineOptions: string[];
  aboutRecommendations: string[];
  keywordAlignment: string[];
  visibilityActions: string[];
  disclaimer: string;
}

export interface CarouselSlide {
  id: string;
  kind: 'hook' | 'point' | 'comparison' | 'quote' | 'list' | 'close';
  bigValue?: string;
  headline: string;
  body: string;
  bgHex: string;
  textHex: string;
  accentHex: string;
  handle: string;
}

export interface BusinessResearchResult {
  companyOrTopic: string;
  summary: string;
  background: string;
  industryAndActivities: string[];
  recentDevelopments: Array<{ headline: string; date: string; detail: string }>;
  competitorsAndPeers: string[];
  marketTrends: string[];
  keyTerms: Array<{ term: string; explanation: string }>;
  limitations: string;
  sources: GroundedSource[];
  retrievedAt: string;
}

export interface LegalResearchResult {
  query: string;
  jurisdiction: string;
  focusArea: string;
  summary: string;
  entries: Array<{
    title: string;
    jurisdiction: string;
    authority: string;
    publicationDate: string;
    source: string;
    sourceUrl?: string;
    implication: string;
  }>;
  terminology: Array<{ term: string; definition: string }>;
  disclaimer: string;
  sources: GroundedSource[];
  retrievedAt: string;
}

export interface FioStructuredReply {
  question: string;
  verifiedFacts: string[];
  analysis: string;
  crossDomainConnections: Array<{ domain: string; connection: string }>;
  researchGaps: string[];
  nextSteps: string[];
  betterQuestions: string[];
  sources: GroundedSource[];
  retrievedAt: string;
  disclaimer: string;
  mode?: 'grounded' | 'mindcase' | 'conceptual';
}

export interface SavedInsight {
  id?: string;
  ownerId: string;
  module: ModuleKey;
  title: string;
  summary: string;
  jurisdiction?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  feedback: 'none' | 'helpful' | 'not_relevant';
  tags: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ContentDraft {
  id?: string;
  ownerId: string;
  kind: 'post' | 'thread' | 'brief' | 'carousel';
  title: string;
  rawIdea?: string;
  body: string;
  platform: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPreferences {
  displayName: string;
  role: string;
  bioSummary: string;
  voiceSample: string;
  interests: string[];
  priorityModules: ModuleKey[];
  jurisdictions: string[];
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  dateLabel: string;
  actionSection: NavSection;
  read: boolean;
}
