import { GoogleGenAI } from '@google/genai';
import type { ProviderSource, ProviderStatus } from './types.js';

export function getGeminiStatus(): ProviderStatus {
  return {
    id: 'gemini',
    name: 'Google Gemini (Grounded Search)',
    role: 'Primary AI reasoning, synthesis, and public web search grounding',
    configured: Boolean(process.env.GEMINI_API_KEY),
    note: process.env.GEMINI_API_KEY
      ? 'Configured server-side via GEMINI_API_KEY.'
      : 'GEMINI_API_KEY is not configured on the server yet.',
  };
}

export function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function extractGroundedSources(
  interaction: { steps?: unknown[] },
  jurisdiction?: string
): ProviderSource[] {
  const seen = new Set<string>();
  const sources: ProviderSource[] = [];
  const retrievalDate = new Date().toISOString().slice(0, 10);
  const steps = Array.isArray(interaction.steps) ? interaction.steps : [];

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as { type?: string; content?: unknown[] };
    if (s.type !== 'model_output' || !Array.isArray(s.content)) continue;
    for (const block of s.content) {
      if (!block || typeof block !== 'object') continue;
      const b = block as { type?: string; annotations?: unknown[] };
      if (b.type !== 'text' || !Array.isArray(b.annotations)) continue;
      for (const ann of b.annotations) {
        if (!ann || typeof ann !== 'object') continue;
        const a = ann as {
          type?: string;
          url?: string;
          title?: string;
          published_at?: string;
          publication_date?: string;
        };
        if (a.type === 'url_citation' && typeof a.url === 'string' && /^https?:\/\//i.test(a.url)) {
          if (!seen.has(a.url)) {
            let fallbackTitle = a.url;
            try {
              fallbackTitle = new URL(a.url).hostname.replace(/^www\./, '');
            } catch {
              continue;
            }
            seen.add(a.url);
            const pubDate =
              (typeof a.publication_date === 'string' && a.publication_date.trim()) ||
              (typeof a.published_at === 'string' && a.published_at.trim()) ||
              undefined;
            sources.push({
              url: a.url,
              title: (a.title && a.title.trim()) || fallbackTitle,
              ...(pubDate ? { publicationDate: pubDate } : {}),
              retrievalDate,
              jurisdiction,
              dataProvider: 'Google Gemini / Google Search',
            });
          }
        }
      }
    }
  }
  return sources;
}

export function parseJsonFromText<T>(raw: string): T | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function runGroundedJson<T>(options: {
  prompt: string;
  systemInstruction: string;
  schema: Record<string, unknown>;
  jurisdiction?: string;
}): Promise<{ data: T; sources: ProviderSource[]; dataProvider: string }> {
  const ai = getAiClient();
  let grounded;
  try {
    grounded = await ai.interactions.create({
      model: 'gemini-helium',
      input: `${options.prompt}\n\nReturn ONLY a single valid JSON object matching the requested fields. Do not fabricate URLs, dates, deadlines, prices, or legal citations. If a detail is not confirmed by retrieved sources, write "Not verified — check source".`,
      system_instruction: options.systemInstruction,
      tools: [{ type: 'google_search' }],
      store: false,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
      throw new Error(
        'GROUNDING_QUOTA_429: Live web search grounding quota has been reached for the current server API key. Please wait briefly or switch to a billing-enabled API key in Settings > Secrets.'
      );
    }
    throw err;
  }

  const sources = extractGroundedSources(grounded, options.jurisdiction);
  const rawText = grounded.output_text ?? '';
  const directParsed = parseJsonFromText<T>(rawText);
  if (directParsed) {
    return { data: directParsed, sources, dataProvider: 'Google Gemini / Google Search' };
  }

  const structured = await ai.interactions.create({
    model: 'gemini-helium',
    input: `Convert the following retrieved research notes strictly into the requested JSON schema. Do NOT invent, embellish, or fabricate any facts, URLs, dates, or figures that are not present in the notes.\n\nRETRIEVED NOTES:\n${rawText}\n\nVERIFIED SOURCE LIST:\n${JSON.stringify(sources)}`,
    system_instruction: 'You are a careful data formatter. Only extract facts explicitly present in the provided notes.',
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: options.schema,
    },
    store: false,
  });

  const parsed = parseJsonFromText<T>(structured.output_text ?? '');
  if (!parsed) {
    throw new Error('Could not structure the research output. Please refine your query and try again.');
  }
  return { data: parsed, sources, dataProvider: 'Google Gemini / Google Search' };
}

export async function runConceptualJson<T>(options: {
  prompt: string;
  systemInstruction: string;
  schema: Record<string, unknown>;
}): Promise<{ data: T; sources: ProviderSource[]; dataProvider: string }> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-3.5-flash-lite',
    input: options.prompt,
    system_instruction: options.systemInstruction,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: options.schema,
    },
    store: false,
  });

  const parsed = parseJsonFromText<T>(interaction.output_text ?? '');
  if (!parsed) {
    throw new Error('Could not structure the conceptual analysis. Please try again.');
  }
  return { data: parsed, sources: [], dataProvider: 'Google Gemini (conceptual mode, no live web search)' };
}
