import type { ProviderStatus } from './types.js';

/**
 * Replaceable external intelligence provider adapter for Mindcase.
 * Intentionally does NOT fabricate API calls or assume undocumented endpoints.
 * Supply MINDCASE_API_KEY and MINDCASE_BASE_URL plus confirmed endpoint paths
 * from Mindcase's official API documentation to activate live queries.
 */
export function getMindcaseStatus(): ProviderStatus {
  const hasKey = Boolean(process.env.MINDCASE_API_KEY);
  const hasUrl = Boolean(process.env.MINDCASE_BASE_URL);
  const configured = hasKey && hasUrl;
  return {
    id: 'mindcase',
    name: 'Mindcase External Intelligence API',
    role: 'Optional replaceable external data feed for supported business/market endpoints',
    configured,
    note: configured
      ? 'Credentials present. Wire confirmed endpoint paths from official Mindcase API documentation inside server/services/mindcaseProvider.ts.'
      : 'Not connected yet. Configure MINDCASE_API_KEY and MINDCASE_BASE_URL on the server once you have documented endpoints.',
  };
}
