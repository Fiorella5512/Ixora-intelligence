import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import {
  getAiClient,
  getGeminiStatus,
  parseJsonFromText,
  runConceptualJson,
  runGroundedJson as runGeminiGroundedJson,
} from './server/services/geminiProvider.js';
import {
  getMindcaseStatus,
  probeMindcaseAgents,
  searchMindcase,
} from './server/services/mindcaseProvider.js';
import type { ProviderSource } from './server/services/types.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

// Lightweight security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

// Lightweight per-IP rate limiter for AI routes (30 req / 60s)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 30;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

app.use('/api/ixora', (req: Request, res: Response, next) => {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    entry.count += 1;
    if (entry.count > RATE_MAX_REQ) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
  }
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets) {
      if (now > v.resetAt) rateBuckets.delete(k);
    }
  }
  next();
});

type GroundedSource = ProviderSource;

function normalizeUrlForCompare(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    parsed.hash = '';
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

function verifyUrlAgainstSources(candidate: unknown, sources: GroundedSource[]): string {
  if (typeof candidate !== 'string' || !candidate.trim()) return '';
  const norm = normalizeUrlForCompare(candidate);
  if (!norm) return '';
  const verifiedSet = new Set(
    sources
      .map((s) => normalizeUrlForCompare(s.url))
      .filter((u): u is string => Boolean(u))
  );
  return verifiedSet.has(norm) ? candidate.trim() : '';
}

async function runGroundedJson<T>(options: {
  prompt: string;
  systemInstruction: string;
  schema: Record<string, unknown>;
  jurisdiction?: string;
}): Promise<{ data: T; sources: GroundedSource[] }> {
  const result = await runGeminiGroundedJson<T>(options);
  return { data: result.data, sources: result.sources };
}

function formatError(err: unknown): { status: number; message: string; code?: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY')) return { status: 503, message: msg, code: 'MISSING_KEY' };
  if (msg.includes('GROUNDING_QUOTA_429')) {
    return {
      status: 429,
      code: 'GROUNDING_QUOTA_429',
      message:
        'Live web search grounding quota has been reached on the current API key. You can switch to conceptual mode (no live web search) right now, or select a billing-enabled key in Settings > Secrets.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      code: 'QUOTA_429',
      message:
        'AI quota limit reached. Please wait briefly, or select a billing-enabled key in Settings > Secrets.',
    };
  }
  if (msg.includes('MINDCASE_AUTH_ERROR')) {
    return { status: 403, code: 'MINDCASE_AUTH_ERROR', message: msg.replace(/^MINDCASE_AUTH_ERROR:\s*/, '') };
  }
  if (msg.includes('MINDCASE_CREDITS_ERROR')) {
    return { status: 402, code: 'MINDCASE_CREDITS_ERROR', message: msg.replace(/^MINDCASE_CREDITS_ERROR:\s*/, '') };
  }
  if (msg.includes('MINDCASE_NOT_CONFIGURED') || msg.includes('MINDCASE_INVALID_URL')) {
    return { status: 503, code: 'MINDCASE_CONFIG_ERROR', message: msg.replace(/^MINDCASE_[A-Z_]+:\s*/, '') };
  }
  if (msg.includes('MINDCASE_NOT_FOUND')) {
    return { status: 404, code: 'MINDCASE_NOT_FOUND', message: msg.replace(/^MINDCASE_NOT_FOUND:\s*/, '') };
  }
  if (msg.includes('MINDCASE_INVALID_PARAMS')) {
    return { status: 422, code: 'MINDCASE_INVALID_PARAMS', message: msg.replace(/^MINDCASE_INVALID_PARAMS:\s*/, '') };
  }
  if (msg.includes('MINDCASE_')) {
    return { status: 502, code: 'MINDCASE_ERROR', message: msg };
  }
  if (msg.includes('404') || msg.includes('NOT_FOUND')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'The configured AI model or endpoint was not found.',
    };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      code: 'AUTH_REJECTED',
      message: 'Server AI credentials were rejected. Check your GEMINI_API_KEY configuration.',
    };
  }
  return { status: 500, message: msg || 'Unexpected intelligence service error.' };
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

// Health & replaceable provider status
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, hasGeminiKey: Boolean(process.env.GEMINI_API_KEY) });
});

app.get('/api/providers', (_req: Request, res: Response) => {
  res.json({
    providers: [
      getGeminiStatus(),
      getMindcaseStatus(),
    ],
  });
});

app.get('/api/providers/mindcase/probe', async (_req: Request, res: Response) => {
  const probe = await probeMindcaseAgents();
  res.json(probe);
});

// 1. Cross-Domain Research Graph (IXORA Signature Differentiator)
const researchSchema = z.object({
  topic: z.string().min(2).max(300),
  interests: z.array(z.string().max(80)).max(12).optional(),
  jurisdictions: z.array(z.string().max(80)).max(8).optional(),
});

app.post('/api/ixora/research', async (req: Request, res: Response) => {
  const parsed = researchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid research topic (2–300 characters).' });
    return;
  }

  const { topic, interests = [], jurisdictions = [] } = parsed.data;
  const jsonSchema = {
    type: 'object',
    properties: {
      topic: { type: 'string' },
      overview: { type: 'string' },
      understanding: { type: 'array', items: { type: 'string' } },
      nodes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            label: { type: 'string' },
            domain: { type: 'string', enum: ['company', 'industry', 'opportunity', 'legal', 'person', 'topic'] },
            summary: { type: 'string' },
            whyItMatters: { type: 'string' },
            suggestedAction: { type: 'string' },
          },
          required: ['id', 'label', 'domain', 'summary', 'whyItMatters', 'suggestedAction'],
        },
      },
      edges: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            source: { type: 'string' },
            target: { type: 'string' },
            relationship: { type: 'string' },
          },
          required: ['source', 'target', 'relationship'],
        },
      },
      researchGaps: { type: 'array', items: { type: 'string' } },
      nextSteps: { type: 'array', items: { type: 'string' } },
    },
    required: ['topic', 'overview', 'understanding', 'nodes', 'edges', 'researchGaps', 'nextSteps'],
  };

  try {
    const { data, sources } = await runGroundedJson<Record<string, unknown>>({
      prompt: `Research this topic across domains: "${topic}".
User context interests: ${interests.join(', ') || 'Global cross-domain'}.
Preferred jurisdictions: ${jurisdictions.join(', ') || 'Global'}.

Produce a JSON object with:
- "topic": concise title
- "overview": 2-3 sentence synthesis grounded strictly in retrieved sources
- "understanding": 3-4 clear explanations of what this means and why it matters
- "nodes": 7 to 9 connected entity nodes spanning domains ("company", "industry", "opportunity", "legal", "person", "topic"), each with short "id" (e.g. "n1"), "label" (max 4 words), "domain", "summary", "whyItMatters", "suggestedAction"
- "edges": 8 to 11 relationships linking those node IDs ("source", "target", "relationship" max 4 words)
- "researchGaps": 2-3 details that cannot be confirmed yet from public reporting
- "nextSteps": 3 concrete actions a reader can take next

Never invent companies, people, legal rulings, stock prices, or job listings. Do not use hype words.`,
      systemInstruction: 'You are IXORA, an analytical global intelligence platform connecting business, legal, industry, career opportunity, and public conversation insights. Separate verified retrieved facts from analytical interpretation.',
      schema: jsonSchema,
    });

    res.json({ ...data, sources, retrievedAt: new Date().toISOString() });
  } catch (err) {
    const e = formatError(err);
    res.status(e.status).json({ error: e.message });
  }
});

// 2. Social Intelligence: Trends & Daily Briefing
const socialTrendsSchema = z.object({
  topic: z.string().min(2).max(200),
  region: z.string().max(100).optional(),
  interests: z.array(z.string().max(80)).max(10).optional(),
});

app.post('/api/ixora/social/trends', async (req: Request, res: Response) => {
  const parsed = socialTrendsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a topic or industry to inspect.' });
    return;
  }

  const { topic, region = 'Global', interests = [] } = parsed.data;
  const jsonSchema = {
    type: 'object',
    properties: {
      briefingSummary: { type: 'string' },
      trends: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            topic: { type: 'string' },
            conversationSummary: { type: 'string' },
            whyItMatters: { type: 'string' },
            contentAngle: { type: 'string' },
            audience: { type: 'string' },
            sourceUrl: { type: 'string' },
            sourceTitle: { type: 'string' },
          },
          required: ['topic', 'conversationSummary', 'whyItMatters', 'contentAngle', 'audience'],
        },
      },
      visibilityRecommendations: { type: 'array', items: { type: 'string' } },
      note: { type: 'string' },
    },
    required: ['briefingSummary', 'trends', 'visibilityRecommendations', 'note'],
  };

  try {
    const { data, sources } = await runGroundedJson<Record<string, unknown>>({
      prompt: `Find current public conversations, emerging industry discussions, and social trend angles around "${topic}" in region "${region}". User interests: ${interests.join(', ') || 'General'}.
Return JSON with:
- "briefingSummary": concise daily social intelligence briefing (3 sentences)
- "trends": 4 to 6 real, current public discussion topics with "topic", "conversationSummary", "whyItMatters", "contentAngle", "audience", and optional "sourceUrl"/"sourceTitle" ONLY from retrieved search results
- "visibilityRecommendations": 3 practical visibility steps
- "note": short reminder that IXORA analyses public web sources and does not access private platform analytics or guarantee reach.`,
      systemInstruction: 'You are IXORA Social Intelligence. Be analytical, practical, and honest. Never promise viral reach or cite private platform analytics.',
      schema: jsonSchema,
    });

    const rawTrends = Array.isArray((data as { trends?: unknown[] }).trends)
      ? ((data as { trends: Array<Record<string, unknown>> }).trends).map((item) => ({
          ...item,
          sourceUrl: verifyUrlAgainstSources(item.sourceUrl, sources) || undefined,
        }))
      : [];

    res.json({ ...data, trends: rawTrends, sources, retrievedAt: new Date().toISOString() });
  } catch (err) {
    const e = formatError(err);
    res.status(e.status).json({ error: e.message });
  }
});

// 3. Social Intelligence: Vocabulary Intelligence
const vocabSchema = z.object({
  topic: z.string().min(2).max(200),
  audience: z.string().max(160).optional(),
});

app.post('/api/ixora/social/vocabulary', async (req: Request, res: Response) => {
  const parsed = vocabSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter an industry or topic.' });
    return;
  }
  const { topic, audience = 'Cross-industry professionals and informed readers' } = parsed.data;
  const jsonSchema = {
    type: 'object',
    properties: {
      topic: { type: 'string' },
      terminology: {
        type: 'array',
        items: {
          type: 'object',
          properties: { term: { type: 'string' }, definition: { type: 'string' } },
          required: ['term', 'definition'],
        },
      },
      keywords: { type: 'array', items: { type: 'string' } },
      searchIntentPhrases: { type: 'array', items: { type: 'string' } },
      emergingExpressions: { type: 'array', items: { type: 'string' } },
      relatedQuestions: { type: 'array', items: { type: 'string' } },
      audienceLanguage: {
        type: 'array',
        items: {
          type: 'object',
          properties: { audience: { type: 'string' }, phrasing: { type: 'string' } },
          required: ['audience', 'phrasing'],
        },
      },
    },
    required: ['topic', 'terminology', 'keywords', 'searchIntentPhrases', 'emergingExpressions', 'relatedQuestions', 'audienceLanguage'],
  };

  try {
    const { data, sources } = await runGroundedJson<Record<string, unknown>>({
      prompt: `Build a Vocabulary Intelligence brief for "${topic}" aimed at "${audience}".
Include:
- "topic": topic name
- "terminology": 5-7 industry-specific terms with plain-English definitions
- "keywords": 8 relevant search keywords
- "searchIntentPhrases": 5 real search-intent phrases people type
- "emergingExpressions": 4 emerging expressions grounded in current public discourse
- "relatedQuestions": 5 genuine questions readers ask
- "audienceLanguage": 3 examples comparing how different audiences phrase the same idea.`,
      systemInstruction: 'You are IXORA Vocabulary Intelligence. Clarify technical language without jargon inflation.',
      schema: jsonSchema,
    });
    res.json({ ...data, sources });
  } catch (err) {
    const e = formatError(err);
    res.status(e.status).json({ error: e.message });
  }
});

// 4. Content Studio: Transform rough idea preserving individual writing voice
const studioDraftSchema = z.object({
  rawIdea: z.string().min(5).max(4000),
  format: z.enum(['post', 'thread', 'brief', 'carousel']),
  platform: z.string().max(80),
  voiceSample: z.string().max(3000).optional(),
  goal: z.string().max(300).optional(),
});

app.post('/api/ixora/studio/draft', async (req: Request, res: Response) => {
  const parsed = studioDraftSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please share a rough idea (at least 5 characters).' });
    return;
  }

  const { rawIdea, format, platform, voiceSample = '', goal = 'Clarity and informed discussion' } = parsed.data;

  try {
    const ai = getAiClient();
    if (format === 'carousel') {
      const schema = {
        type: 'object',
        properties: {
          title: { type: 'string' },
          voiceNotes: { type: 'string' },
          slides: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                kind: { type: 'string', enum: ['hook', 'point', 'comparison', 'quote', 'list', 'close'] },
                bigValue: { type: 'string' },
                headline: { type: 'string' },
                body: { type: 'string' },
              },
              required: ['kind', 'headline', 'body'],
            },
          },
        },
        required: ['title', 'voiceNotes', 'slides'],
      };

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Turn this rough idea into a crisp 5 to 6 slide editorial carousel storyboard for ${platform}.
Goal: ${goal}.
Rough idea: """${rawIdea}"""
Author's writing voice sample (preserve rhythm, vocabulary, and directness): """${voiceSample || 'Clear, thoughtful, plain-English, analytical, no hype.'}"""

Rules:
- Slide 1 must be "hook" with a sharp, specific claim (max 9 words headline, max 20 words body).
- Vary slide kinds across the set ("point", "comparison", "quote", "list").
- Final slide is "close" with a calm takeaway or discussion prompt.
- Max 28 words per slide. Sentence case. Zero AI clichés ("unlock", "elevate", "game-changer", "seamless").`,
        system_instruction: 'You are IXORA Content Studio. You structure the user’s real thinking into sharp, publishable slides while preserving their authentic voice.',
        response_format: { type: 'text', mime_type: 'application/json', schema },
        store: false,
      });

      const data = parseJsonFromText<Record<string, unknown>>(interaction.output_text ?? '');
      if (!data) throw new Error('Could not parse carousel storyboard output.');
      res.json(data);
      return;
    }

    const schema = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        draft: { type: 'string' },
        voiceNotes: { type: 'string' },
        structuralChoices: { type: 'array', items: { type: 'string' } },
        factCheckReminders: { type: 'array', items: { type: 'string' } },
      },
      required: ['title', 'draft', 'voiceNotes', 'structuralChoices', 'factCheckReminders'],
    };

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Transform the rough idea below into a structured ${format} for ${platform}.
Goal: ${goal}.
Rough idea: """${rawIdea}"""
Author's voice sample (match sentence length, directness, phrasing, and tone without copying verbatim): """${voiceSample || 'Clear, measured, intelligent, direct, plain-English.'}"""

Do NOT use hype words ("unlock", "elevate", "seamless", "game-changer", "in today's fast-paced world"). Do NOT invent statistics or anecdotes that are not in the user's input — instead flag any place where the author should add their own example or verify a figure in "factCheckReminders".`,
      system_instruction: 'You are IXORA Content Studio. Preserve the author’s individual voice and never fabricate personal stories or statistics.',
      response_format: { type: 'text', mime_type: 'application/json', schema },
      store: false,
    });

    const data = parseJsonFromText<Record<string, unknown>>(interaction.output_text ?? '');
    if (!data) throw new Error('Could not parse content draft.');
    res.json(data);
  } catch (err) {
    const e = formatError(err);
    res.status(e.status).json({ error: e.message });
  }
});

// 5. Social Intelligence: LinkedIn Profile Review (user-provided information only)
const profileReviewSchema = z.object({
  headline: z.string().max(400),
  about: z.string().max(4000),
  experience: z.string().max(5000),
  goal: z.string().max(500),
});

app.post('/api/ixora/social/profile-review', async (req: Request, res: Response) => {
  const parsed = profileReviewSchema.safeParse(req.body);
  if (!parsed.success || (!parsed.data.headline.trim() && !parsed.data.about.trim())) {
    res.status(400).json({ error: 'Please paste at least your LinkedIn headline or About section.' });
    return;
  }

  const schema = {
    type: 'object',
    properties: {
      strengths: { type: 'array', items: { type: 'string' } },
      positioningGaps: { type: 'array', items: { type: 'string' } },
      headlineOptions: { type: 'array', items: { type: 'string' } },
      aboutRecommendations: { type: 'array', items: { type: 'string' } },
      keywordAlignment: { type: 'array', items: { type: 'string' } },
      visibilityActions: { type: 'array', items: { type: 'string' } },
      disclaimer: { type: 'string' },
    },
    required: ['strengths', 'positioningGaps', 'headlineOptions', 'aboutRecommendations', 'keywordAlignment', 'visibilityActions', 'disclaimer'],
  };

  try {
    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Audit this user-provided LinkedIn profile against their stated goal. Never invent degrees, metrics, or employers not listed.
Goal: ${parsed.data.goal || 'Clear professional visibility and relevant opportunity discovery.'}
Headline: """${parsed.data.headline}"""
About: """${parsed.data.about}"""
Experience summary: """${parsed.data.experience}"""`,
      system_instruction: 'You are IXORA Social Intelligence. Give concrete, candid editorial feedback based solely on the information provided. Do not promise reach or recruiter outcomes.',
      response_format: { type: 'text', mime_type: 'application/json', schema },
      store: false,
    });
    const data = parseJsonFromText<Record<string, unknown>>(interaction.output_text ?? '');
    if (!data) throw new Error('Could not structure profile review.');
    res.json(data);
  } catch (err) {
    const e = formatError(err);
    res.status(e.status).json({ error: e.message });
  }
});

// 6. Opportunity Intelligence: Live Search Discovery (NO invented opportunities/deadlines)
const oppSearchSchema = z.object({
  query: z.string().min(2).max(200),
  category: z.string().max(80).optional(),
  location: z.string().max(120).optional(),
  workMode: z.string().max(60).optional(),
});

app.post('/api/ixora/opportunities/discover', async (req: Request, res: Response) => {
  const parsed = oppSearchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a role, field, or opportunity keyword.' });
    return;
  }

  const { query, category = 'All', location = 'Global', workMode = 'Any' } = parsed.data;
  const jsonSchema = {
    type: 'object',
    properties: {
      opportunities: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            organisation: { type: 'string' },
            category: {
              type: 'string',
              enum: [
                'Job',
                'Internship',
                'Scholarship',
                'Fellowship',
                'Graduate Programme',
                'Competition',
                'Professional Development',
                'Business Opportunity',
              ],
            },
            location: { type: 'string' },
            workMode: { type: 'string', enum: ['Remote', 'Hybrid', 'Onsite', 'Not specified'] },
            eligibility: { type: 'string' },
            deadline: { type: 'string' },
            applicationLink: { type: 'string' },
            source: { type: 'string' },
            dateVerified: { type: 'string' },
          },
          required: ['title', 'organisation', 'category', 'location', 'workMode', 'eligibility', 'deadline', 'applicationLink', 'source', 'dateVerified'],
        },
      },
      searchNotes: { type: 'string' },
    },
    required: ['opportunities', 'searchNotes'],
  };

  try {
    const { data, sources } = await runGroundedJson<{ opportunities: unknown[]; searchNotes: string }>({
      prompt: `Search for REAL, currently published or verifiable opportunities matching: "${query}".
Category filter: ${category}. Location preference: ${location}. Work mode preference: ${workMode}.
Today's date is ${todayIsoDate()}.

CRITICAL HONESTY RULES:
1. NEVER invent an opportunity, organisation, deadline, eligibility requirement, or URL.
2. Only include opportunities that actually appear in your Google Search results.
3. If an exact deadline or eligibility detail is NOT explicitly shown in the retrieved source, write "Not specified in source — verify on official page".
4. "applicationLink" must be a real URL from the retrieved search results; never guess or synthesize URLs.
5. Set "dateVerified" to "${todayIsoDate()}" (the retrieval date).
6. If fewer than 4 real opportunities are found, return only the real ones and explain in "searchNotes".`,
      systemInstruction: 'You are IXORA Opportunity Intelligence. Truthfulness overrides completeness: never fabricate opportunities, deadlines, or eligibility criteria.',
      schema: jsonSchema,
    });

    const verifiedOpps = Array.isArray(data.opportunities)
      ? (data.opportunities as Array<Record<string, unknown>>).map((opp) => ({
          ...opp,
          applicationLink: verifyUrlAgainstSources(opp.applicationLink, sources),
        }))
      : [];

    res.json({
      opportunities: verifiedOpps,
      searchNotes: data.searchNotes || '',
      sources,
      retrievedAt: new Date().toISOString(),
    });
  } catch (err) {
    const e = formatError(err);
    res.status(e.status).json({ error: e.message });
  }
});

// 7. Opportunity Fit Analysis
const fitSchema = z.object({
  opportunityTitle: z.string().min(2).max(200),
  organisation: z.string().max(200),
  eligibility: z.string().min(2).max(4000),
  userBackground: z.string().min(10).max(6000),
});

app.post('/api/ixora/opportunities/fit', async (req: Request, res: Response) => {
  const parsed = fitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide both opportunity requirements and your background summary.' });
    return;
  }

  const schema = {
    type: 'object',
    properties: {
      meets: { type: 'array', items: { type: 'string' } },
      missing: { type: 'array', items: { type: 'string' } },
      evidenceToProvide: { type: 'array', items: { type: 'string' } },
      improvements: { type: 'array', items: { type: 'string' } },
      disclaimer: { type: 'string' },
    },
    required: ['meets', 'missing', 'evidenceToProvide', 'improvements', 'disclaimer'],
  };

  try {
    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Compare the candidate background against this opportunity truthfully. Do NOT assign a fake percentage score.
Opportunity: ${parsed.data.opportunityTitle} at ${parsed.data.organisation}
Stated requirements / eligibility: """${parsed.data.eligibility}"""
Candidate background: """${parsed.data.userBackground}"""

Clearly identify:
- "meets": requirements clearly supported by the provided background
- "missing": requirements absent or unclear in the provided background
- "evidenceToProvide": specific documents, work samples, or verified proof the candidate should prepare
- "improvements": practical steps to strengthen the application before applying
- "disclaimer": short note that eligibility decisions rest solely with the organisation.`,
      system_instruction: 'You are IXORA Opportunity Fit Analysis. Be honest, rigorous, and constructive without fabricating qualifications.',
      response_format: { type: 'text', mime_type: 'application/json', schema },
      store: false,
    });
    const data = parseJsonFromText<Record<string, unknown>>(interaction.output_text ?? '');
    if (!data) throw new Error('Could not parse fit analysis.');
    res.json(data);
  } catch (err) {
    const e = formatError(err);
    res.status(e.status).json({ error: e.message });
  }
});

// 8. Opportunity Application Kit (CV bullets, Cover Letter, Interview Prep)
const kitSchema = z.object({
  opportunityTitle: z.string().min(2).max(200),
  organisation: z.string().max(200),
  eligibility: z.string().max(4000),
  userBackground: z.string().min(10).max(6000),
  voiceSample: z.string().max(2000).optional(),
});

app.post('/api/ixora/opportunities/kit', async (req: Request, res: Response) => {
  const parsed = kitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide the opportunity details and your background to draft materials.' });
    return;
  }

  const schema = {
    type: 'object',
    properties: {
      cvBullets: { type: 'array', items: { type: 'string' } },
      coverLetter: { type: 'string' },
      interviewQuestions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            question: { type: 'string' },
            focus: { type: 'string' },
            framework: { type: 'string' },
          },
          required: ['question', 'focus', 'framework'],
        },
      },
      caveat: { type: 'string' },
    },
    required: ['cvBullets', 'coverLetter', 'interviewQuestions', 'caveat'],
  };

  try {
    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Draft tailored application materials based ONLY on the candidate's real background. Never invent employers, degrees, awards, or numbers; use clear bracketed placeholders like [insert verified metric] where the user should add proof.
Opportunity: ${parsed.data.opportunityTitle} — ${parsed.data.organisation}
Requirements: """${parsed.data.eligibility}"""
Background: """${parsed.data.userBackground}"""
Voice preference: """${parsed.data.voiceSample || 'Measured, direct, credible, concise.'}"""`,
      system_instruction: 'You are IXORA Application Studio. Produce sharp, factual CV bullet suggestions, a grounded cover letter draft, and realistic interview prep prompts.',
      response_format: { type: 'text', mime_type: 'application/json', schema },
      store: false,
    });
    const data = parseJsonFromText<Record<string, unknown>>(interaction.output_text ?? '');
    if (!data) throw new Error('Could not parse application kit.');
    res.json(data);
  } catch (err) {
    const e = formatError(err);
    res.status(e.status).json({ error: e.message });
  }
});

// 9. Business Intelligence Research (NO live stock prices or invented financial statements)
const businessSchema = z.object({
  query: z.string().min(2).max(200),
  mode: z.enum(['company', 'industry', 'comparison', 'ma']).optional(),
});

app.post('/api/ixora/business/research', async (req: Request, res: Response) => {
  const parsed = businessSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a company, industry, or corporate development.' });
    return;
  }

  const { query, mode = 'company' } = parsed.data;
  const jsonSchema = {
    type: 'object',
    properties: {
      companyOrTopic: { type: 'string' },
      summary: { type: 'string' },
      background: { type: 'string' },
      industryAndActivities: { type: 'array', items: { type: 'string' } },
      recentDevelopments: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            headline: { type: 'string' },
            date: { type: 'string' },
            detail: { type: 'string' },
          },
          required: ['headline', 'date', 'detail'],
        },
      },
      competitorsAndPeers: { type: 'array', items: { type: 'string' } },
      marketTrends: { type: 'array', items: { type: 'string' } },
      keyTerms: {
        type: 'array',
        items: {
          type: 'object',
          properties: { term: { type: 'string' }, explanation: { type: 'string' } },
          required: ['term', 'explanation'],
        },
      },
      limitations: { type: 'string' },
    },
    required: ['companyOrTopic', 'summary', 'background', 'industryAndActivities', 'recentDevelopments', 'competitorsAndPeers', 'marketTrends', 'keyTerms', 'limitations'],
  };

  try {
    const { data, sources } = await runGroundedJson<Record<string, unknown>>({
      prompt: `Conduct grounded public-source business intelligence research for "${query}" (focus: ${mode}).
CRITICAL RULES:
- Do NOT invent live stock prices, intraday quotes, private revenue figures, or unverified financial statements.
- Include publication dates on recent developments only when confirmed in retrieved sources (otherwise write "Date not confirmed").
- Clearly state informational limitations in "limitations", including that this is educational/research intelligence and NOT financial advice.`,
      systemInstruction: 'You are IXORA Business Intelligence. Deliver sober, sourced corporate and industry analysis without financial advice or fabricated metrics.',
      schema: jsonSchema,
    });
    res.json({ ...data, sources, retrievedAt: new Date().toISOString() });
  } catch (err) {
    const e = formatError(err);
    res.status(e.status).json({ error: e.message });
  }
});

// 10. Legal Intelligence Research (Jurisdiction, source, date, authority; NOT legal advice)
const legalSchema = z.object({
  query: z.string().min(2).max(240),
  jurisdiction: z.string().min(2).max(120),
  focusArea: z.string().max(120).optional(),
});

app.post('/api/ixora/legal/research', async (req: Request, res: Response) => {
  const parsed = legalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please specify a legal topic and jurisdiction.' });
    return;
  }

  const { query, jurisdiction, focusArea = 'Corporate and commercial law' } = parsed.data;
  const jsonSchema = {
    type: 'object',
    properties: {
      query: { type: 'string' },
      jurisdiction: { type: 'string' },
      focusArea: { type: 'string' },
      summary: { type: 'string' },
      entries: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            jurisdiction: { type: 'string' },
            authority: { type: 'string' },
            publicationDate: { type: 'string' },
            source: { type: 'string' },
            sourceUrl: { type: 'string' },
            implication: { type: 'string' },
          },
          required: ['title', 'jurisdiction', 'authority', 'publicationDate', 'source', 'implication'],
        },
      },
      terminology: {
        type: 'array',
        items: {
          type: 'object',
          properties: { term: { type: 'string' }, definition: { type: 'string' } },
          required: ['term', 'definition'],
        },
      },
      disclaimer: { type: 'string' },
    },
    required: ['query', 'jurisdiction', 'focusArea', 'summary', 'entries', 'terminology', 'disclaimer'],
  };

  try {
    const { data, sources } = await runGroundedJson<Record<string, unknown>>({
      prompt: `Conduct legal and regulatory intelligence research on "${query}" for jurisdiction "${jurisdiction}" in focus area "${focusArea}".
CRITICAL RULES:
- Never fabricate statutes, case citations, court rulings, section numbers, or effective dates.
- Every entry must list: "title", "jurisdiction", "authority" (statute, regulator, court, or "Authority not specified in source"), "publicationDate" (or "Date not verified"), "source", optional "sourceUrl" ONLY from retrieved search results, and "implication".
- Include a clear "disclaimer" stating this is general legal information for research purposes, not legal advice.`,
      systemInstruction: 'You are IXORA Legal Intelligence. Be jurisdictionally disciplined, never invent legal citations, and clearly distinguish legal information from legal advice.',
      schema: jsonSchema,
      jurisdiction,
    });
    const verifiedEntries = Array.isArray((data as { entries?: unknown[] }).entries)
      ? ((data as { entries: Array<Record<string, unknown>> }).entries).map((entry) => ({
          ...entry,
          sourceUrl: verifyUrlAgainstSources(entry.sourceUrl, sources) || undefined,
        }))
      : [];

    res.json({ ...data, entries: verifiedEntries, sources, retrievedAt: new Date().toISOString() });
  } catch (err) {
    const e = formatError(err);
    res.status(e.status).json({ error: e.message });
  }
});

// 11. FIO — Central AI Research Assistant
const fioSchema = z.object({
  question: z.string().min(2).max(2000),
  activeModule: z.string().max(60).optional(),
  workspaceContext: z.string().max(6000).optional(),
  interests: z.array(z.string().max(80)).max(12).optional(),
  mode: z.enum(['grounded', 'mindcase', 'conceptual']).optional(),
  conversationHistory: z
    .array(
      z.object({
        question: z.string().max(600),
        analysis: z.string().max(1200),
      })
    )
    .max(4)
    .optional(),
});

app.post('/api/ixora/fio', async (req: Request, res: Response) => {
  const parsed = fioSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please ask a clear research question.' });
    return;
  }

  const {
    question,
    activeModule = 'overview',
    workspaceContext = '',
    interests = [],
    mode = 'grounded',
    conversationHistory = [],
  } = parsed.data;
  const jsonSchema = {
    type: 'object',
    properties: {
      question: { type: 'string' },
      verifiedFacts: { type: 'array', items: { type: 'string' } },
      analysis: { type: 'string' },
      crossDomainConnections: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            domain: { type: 'string' },
            connection: { type: 'string' },
          },
          required: ['domain', 'connection'],
        },
      },
      researchGaps: { type: 'array', items: { type: 'string' } },
      nextSteps: { type: 'array', items: { type: 'string' } },
      betterQuestions: { type: 'array', items: { type: 'string' } },
      disclaimer: { type: 'string' },
    },
    required: ['question', 'verifiedFacts', 'analysis', 'crossDomainConnections', 'researchGaps', 'nextSteps', 'betterQuestions', 'disclaimer'],
  };

  const priorTurns = conversationHistory.length
    ? `\nRecent conversation turns (for continuity only — re-verify facts from sources):\n${conversationHistory
        .map((t, i) => `Turn ${i + 1} Q: ${t.question}\nTurn ${i + 1} Summary: ${t.analysis}`)
        .join('\n')}\n`
    : '';

  try {
    if (mode === 'conceptual') {
      const { data } = await runConceptualJson<Record<string, unknown>>({
        prompt: `User question for FIO (CONCEPTUAL MODE — NO LIVE WEB SEARCH): "${question}"
Current IXORA module: ${activeModule}.
User interests: ${interests.join(', ') || 'Cross-domain global intelligence'}.
Workspace context supplied by user's current IXORA view: """${workspaceContext}"""${priorTurns}

CRITICAL HONESTY RULES:
- Live web search is NOT active for this reply. Do NOT claim to know today's prices, current market flows, live news, recent rulings, deadlines, or live URLs.
- Set "verifiedFacts" to an empty array [].
- In "analysis": explain clearly what conceptual frameworks, market drivers, institutions, and authoritative primary sources (e.g., official central banks, exchanges, regulators, filings) the user should inspect to answer their question accurately right now.
- "crossDomainConnections": 2-4 connections across IXORA modules (Business, Legal, Opportunity, Social Intelligence).
- "researchGaps": explicitly note that live/current figures could not be retrieved without live web search, plus 2 specific facts the user should verify.
- "nextSteps": 2-3 practical verification actions naming real official institutions/sources where relevant (without fabricating URLs).
- "betterQuestions": 2-3 sharper follow-up research questions.
- "disclaimer": clearly state this is conceptual AI analysis with no live web search, not verified current data, and not legal or financial advice.`,
        systemInstruction: 'You are FIO, IXORA’s central research assistant running in explicit conceptual mode without live web search. Never fabricate live data, prices, dates, or citations.',
        schema: jsonSchema,
      });

      res.json({
        ...data,
        verifiedFacts: [],
        sources: [],
        mode: 'conceptual',
        retrievedAt: new Date().toISOString(),
      });
      return;
    }

    if (mode === 'mindcase') {
      const mindcaseResult = await searchMindcase(question, { maxResults: 8 });
      if (mindcaseResult.rows.length === 0) {
        res.status(404).json({
          error:
            'Mindcase returned zero results for this query. Try broadening your wording or switch to Conceptual (no web) mode.',
          code: 'MINDCASE_EMPTY',
        });
        return;
      }

      const compactRows = mindcaseResult.rows.map((row, idx) => ({
        index: idx + 1,
        title: row.title,
        source: row.source || '',
        publicationDate: row.publicationDate || 'Date not specified',
        url: row.url,
        snippet: row.snippet || '',
      }));

      const { data } = await runConceptualJson<Record<string, unknown>>({
        prompt: `User question for FIO (GROUNDED VIA MINDCASE ${mindcaseResult.agent.toUpperCase()}): "${question}"
Current IXORA module: ${activeModule}.
User interests: ${interests.join(', ') || 'Cross-domain global intelligence'}.
Workspace context supplied by user's current IXORA view: """${workspaceContext}"""${priorTurns}

RETRIEVED EXTERNAL RESULTS FROM MINDCASE (ONLY use facts explicitly present below):
${JSON.stringify(compactRows, null, 2)}

CRITICAL HONESTY RULES:
- Put 2-5 concise factual points in "verifiedFacts" ONLY if explicitly stated in the Mindcase results above. Mention the publisher/date where present. Do NOT add facts from memory there.
- In "analysis": synthesize what these retrieved items suggest in plain English (clearly framed as AI-generated analysis).
- "crossDomainConnections": 2-4 connections across IXORA modules (Business, Legal, Opportunity, Social Intelligence).
- "researchGaps": 2-3 details not confirmed by the retrieved Mindcase headlines/snippets (note that snippets may not contain full articles).
- "nextSteps": 2-3 practical verification actions referencing the retrieved publishers/sources.
- "betterQuestions": 2-3 sharper follow-up questions.
- "disclaimer": clearly distinguish Mindcase-retrieved headlines/snippets, AI-generated analysis, and professional advice (not legal or financial advice).`,
        systemInstruction:
          'You are FIO, IXORA’s central research assistant synthesizing verified Mindcase external search results. Never fabricate facts, figures, dates, or URLs not present in the retrieved rows.',
        schema: jsonSchema,
      });

      res.json({
        ...data,
        sources: mindcaseResult.sources,
        mode: 'mindcase',
        retrievedAt: new Date().toISOString(),
      });
      return;
    }

    const { data, sources } = await runGroundedJson<Record<string, unknown>>({
      prompt: `User question for FIO: "${question}"
Current IXORA module: ${activeModule}.
User interests: ${interests.join(', ') || 'Cross-domain global intelligence'}.
Workspace context supplied by user's current IXORA view: """${workspaceContext}"""${priorTurns}

Structure your response rigorously:
- "question": concise restatement
- "verifiedFacts": 2-5 factual points strictly grounded in retrieved web sources or provided workspace context. If no external source confirms a point, do NOT put it here.
- "analysis": clear plain-language synthesis explaining what the facts mean (explicitly framed as AI-generated analysis).
- "crossDomainConnections": 2-4 connections across IXORA modules (Business, Legal, Opportunity, Social Intelligence).
- "researchGaps": 2-3 unknowns, missing evidence, or caveats where verification is required.
- "nextSteps": 2-3 practical next actions.
- "betterQuestions": 2-3 sharper follow-up research questions.
- "disclaimer": short note separating retrieved facts, AI analysis, and professional advice (not legal or financial advice).

Never fabricate sources or pretend to have retrieved documents not present in search results.`,
      systemInstruction: 'You are FIO, IXORA’s central research assistant. Never act like a generic chatbot. Always separate verified retrieved facts from AI analysis, identify gaps honestly, and connect insights across domains.',
      schema: jsonSchema,
    });
    res.json({ ...data, sources, mode: 'grounded', retrievedAt: new Date().toISOString() });
  } catch (err) {
    const e = formatError(err);
    res.status(e.status).json({ error: e.message, ...(e.code ? { code: e.code } : {}) });
  }
});

// Ensure unmatched API routes always return JSON instead of HTML 404s
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Requested API route was not found on this server.' });
});

// Serve Vite in dev, static dist in production
async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/.*/, (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IXORA server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start IXORA server:', err);
  process.exit(1);
});
