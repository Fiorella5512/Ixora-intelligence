import type { ProviderSource, ProviderStatus } from './types.js';

export interface MindcaseRow {
  title: string;
  url: string;
  snippet?: string;
  source?: string;
  publicationDate?: string;
  raw: Record<string, unknown>;
}

export interface MindcaseSearchResult {
  agent: 'google/news' | 'google/search';
  rows: MindcaseRow[];
  sources: ProviderSource[];
  dataProvider: string;
}

export interface MindcaseProbeResult {
  configured: boolean;
  host: string;
  checks: Array<{
    agent: string;
    ok: boolean;
    status: number;
    detail: string;
  }>;
}

function getNormalizedBaseUrl(): string {
  const raw = (process.env.MINDCASE_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return 'https://api.mindcase.co/v1';
  if (/\/v1$/i.test(raw)) return raw;
  return `${raw}/v1`;
}

function getSafeHost(urlStr: string): string {
  try {
    return new URL(urlStr).host;
  } catch {
    return 'invalid-url';
  }
}

export function getMindcaseStatus(): ProviderStatus {
  const hasKey = Boolean(process.env.MINDCASE_API_KEY?.trim());
  const hasUrl = Boolean(process.env.MINDCASE_BASE_URL?.trim());
  const configured = hasKey && hasUrl;
  const host = hasUrl ? getSafeHost(process.env.MINDCASE_BASE_URL!.trim()) : '';

  return {
    id: 'mindcase',
    name: 'Mindcase External Intelligence API',
    role: 'External live web & news retrieval via Mindcase Google News / Google Search agents',
    configured,
    note: configured
      ? `Configured for ${host} (google/news and google/search agents wired).`
      : 'Not connected yet. Configure MINDCASE_API_KEY and MINDCASE_BASE_URL on the server.',
  };
}

function getMindcaseCredentials(): { baseUrl: string; apiKey: string } {
  const apiKey = (process.env.MINDCASE_API_KEY || '').trim();
  const baseUrlRaw = (process.env.MINDCASE_BASE_URL || '').trim();
  if (!apiKey || !baseUrlRaw) {
    throw new Error(
      'MINDCASE_NOT_CONFIGURED: MINDCASE_API_KEY or MINDCASE_BASE_URL is missing on the server.'
    );
  }
  let parsed: URL;
  try {
    parsed = new URL(baseUrlRaw);
  } catch {
    throw new Error(
      'MINDCASE_INVALID_URL: MINDCASE_BASE_URL is not a valid URL. Expected https://api.mindcase.co/v1.'
    );
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('MINDCASE_INVALID_URL: MINDCASE_BASE_URL must use https://.');
  }
  return { baseUrl: getNormalizedBaseUrl(), apiKey };
}

function safeString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function extractHttpUrl(obj: Record<string, unknown>): string {
  for (const key of ['articleUrl', 'link', 'url', 'sourceUrl', 'destinationUrl']) {
    const candidate = safeString(obj[key]);
    if (/^https?:\/\//i.test(candidate)) return candidate;
  }
  return '';
}

function extractRow(item: unknown): MindcaseRow | null {
  if (!item || typeof item !== 'object') return null;
  const obj = item as Record<string, unknown>;
  const url = extractHttpUrl(obj);
  if (!url) return null;

  let hostFallback = url;
  try {
    hostFallback = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }

  const title =
    safeString(obj.title) ||
    safeString(obj.headline) ||
    safeString(obj.name) ||
    hostFallback;
  const snippet =
    safeString(obj.snippet) ||
    safeString(obj.description) ||
    safeString(obj.summary) ||
    undefined;
  const source =
    safeString(obj.source) ||
    safeString(obj.publisher) ||
    safeString(obj.domain) ||
    hostFallback;
  const publicationDate =
    safeString(obj.publishedAt) ||
    safeString(obj.published_at) ||
    safeString(obj.publicationDate) ||
    safeString(obj.date) ||
    undefined;

  return { title, url, snippet, source, publicationDate, raw: obj };
}

function formatMindcaseHttpError(status: number, bodyText: string, agent: string): Error {
  let detail = '';
  try {
    const parsed = JSON.parse(bodyText) as { error?: unknown; message?: unknown; detail?: unknown };
    if (typeof parsed.error === 'string') detail = parsed.error;
    else if (typeof parsed.message === 'string') detail = parsed.message;
    else if (typeof parsed.detail === 'string') detail = parsed.detail;
    else if (parsed.error && typeof parsed.error === 'object' && 'message' in parsed.error) {
      detail = String((parsed.error as { message?: unknown }).message || '');
    }
  } catch {
    detail = bodyText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
  }

  const suffix = detail ? ` (${detail})` : '';
  if (status === 401 || status === 403) {
    return new Error(`MINDCASE_AUTH_ERROR: Mindcase rejected MINDCASE_API_KEY (HTTP ${status})${suffix}.`);
  }
  if (status === 402) {
    return new Error(`MINDCASE_CREDITS_ERROR: Mindcase wallet balance is insufficient (HTTP 402)${suffix}.`);
  }
  if (status === 404) {
    return new Error(
      `MINDCASE_NOT_FOUND: Mindcase endpoint "${agent}" was not found on the configured base URL (HTTP 404)${suffix}.`
    );
  }
  if (status === 422) {
    return new Error(
      `MINDCASE_INVALID_PARAMS: Mindcase rejected parameters for "${agent}" (HTTP 422)${suffix}.`
    );
  }
  return new Error(`MINDCASE_HTTP_${status}: Mindcase request to "${agent}" failed (HTTP ${status})${suffix}.`);
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 35_000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function probeMindcaseAgents(): Promise<MindcaseProbeResult> {
  const status = getMindcaseStatus();
  if (!status.configured) {
    return { configured: false, host: '', checks: [] };
  }

  const { baseUrl, apiKey } = getMindcaseCredentials();
  const host = getSafeHost(baseUrl);
  const agents = ['google/news', 'google/search'];
  const checks: MindcaseProbeResult['checks'] = [];

  for (const agent of agents) {
    try {
      const res = await fetchWithTimeout(
        `${baseUrl}/data/${agent}?expand=options`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            Accept: 'application/json',
          },
        },
        12_000
      );
      const text = await res.text();
      if (res.ok) {
        let paramHint = 'Reachable';
        try {
          const json = JSON.parse(text) as Record<string, unknown>;
          const keys = Object.keys(json).slice(0, 6);
          if (keys.length) paramHint = `OK (keys: ${keys.join(', ')})`;
        } catch {
          paramHint = 'OK';
        }
        checks.push({ agent, ok: true, status: res.status, detail: paramHint });
      } else {
        const clean = text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
        checks.push({ agent, ok: false, status: res.status, detail: clean || `HTTP ${res.status}` });
      }
    } catch (err) {
      checks.push({
        agent,
        ok: false,
        status: 0,
        detail: err instanceof Error ? err.message : 'Network error',
      });
    }
  }

  return { configured: true, host, checks };
}

async function runMindcaseAgent(
  agent: 'google/news' | 'google/search',
  params: Record<string, unknown>
): Promise<MindcaseRow[]> {
  const { baseUrl, apiKey } = getMindcaseCredentials();
  const res = await fetchWithTimeout(
    `${baseUrl}/data/${agent}/run?wait=true`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ params }),
    },
    40_000
  );

  const text = await res.text();
  if (!res.ok) {
    throw formatMindcaseHttpError(res.status, text, agent);
  }

  let payload: {
    status?: string;
    job_id?: string;
    data?: unknown[];
  };
  try {
    payload = JSON.parse(text) as { status?: string; job_id?: string; data?: unknown[] };
  } catch {
    throw new Error(`MINDCASE_PARSE_ERROR: Mindcase returned non-JSON output for "${agent}".`);
  }

  if (payload.status === 'running' && payload.job_id) {
    const jobId = payload.job_id;
    for (let attempt = 0; attempt < 3; attempt++) {
      await new Promise((r) => setTimeout(r, 2500));
      const pollRes = await fetchWithTimeout(
        `${baseUrl}/jobs/${encodeURIComponent(jobId)}/results`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
        },
        15_000
      );
      if (!pollRes.ok) continue;
      const pollText = await pollRes.text();
      try {
        const polled = JSON.parse(pollText) as { status?: string; data?: unknown[] };
        if (Array.isArray(polled.data) && polled.data.length > 0) {
          payload = polled;
          break;
        }
        if (polled.status === 'completed' || polled.status === 'failed') {
          payload = polled;
          break;
        }
      } catch {
        continue;
      }
    }
  }

  if (!Array.isArray(payload.data)) {
    return [];
  }

  return payload.data
    .map((item) => extractRow(item))
    .filter((row): row is MindcaseRow => Boolean(row));
}

export async function searchMindcase(
  query: string,
  options?: { jurisdiction?: string; maxResults?: number }
): Promise<MindcaseSearchResult> {
  const maxResults = Math.min(Math.max(options?.maxResults ?? 8, 3), 12);
  const retrievalDate = new Date().toISOString().slice(0, 10);

  let usedAgent: 'google/news' | 'google/search' = 'google/news';
  let rows: MindcaseRow[] = [];
  let firstError: unknown;

  try {
    rows = await runMindcaseAgent('google/news', { query, maxResults });
  } catch (err) {
    firstError = err;
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('MINDCASE_AUTH_ERROR') || msg.includes('MINDCASE_CREDITS_ERROR') || msg.includes('MINDCASE_NOT_CONFIGURED')) {
      throw err;
    }
  }

  if (rows.length === 0) {
    try {
      const searchRows = await runMindcaseAgent('google/search', { query, maxResults });
      if (searchRows.length > 0) {
        usedAgent = 'google/search';
        rows = searchRows;
      } else if (firstError) {
        throw firstError;
      }
    } catch (searchErr) {
      if (firstError) {
        const a = firstError instanceof Error ? firstError.message : String(firstError);
        const b = searchErr instanceof Error ? searchErr.message : String(searchErr);
        throw new Error(`${a} | Fallback search error: ${b}`);
      }
      throw searchErr;
    }
  }

  const seen = new Set<string>();
  const sources: ProviderSource[] = [];
  for (const row of rows) {
    if (seen.has(row.url)) continue;
    seen.add(row.url);
    sources.push({
      url: row.url,
      title: row.title,
      ...(row.publicationDate ? { publicationDate: row.publicationDate } : {}),
      retrievalDate,
      ...(options?.jurisdiction ? { jurisdiction: options.jurisdiction } : {}),
      dataProvider: usedAgent === 'google/news' ? 'Mindcase / Google News' : 'Mindcase / Google Search',
    });
  }

  return {
    agent: usedAgent,
    rows,
    sources,
    dataProvider: usedAgent === 'google/news' ? 'Mindcase / Google News' : 'Mindcase / Google Search',
  };
}
