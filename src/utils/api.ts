export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function readApiJson<T = unknown>(
  res: Response,
  fallbackError: string
): Promise<T> {
  const raw = await res.text();
  if (!raw.trim()) {
    if (!res.ok) throw new ApiError(fallbackError, res.status);
    return {} as T;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    if (res.ok) {
      throw new ApiError('The server returned an unexpected response. Please try again.', res.status);
    }
    if (res.status === 404) {
      throw new ApiError(
        `${fallbackError} The backend API route returned 404 — refresh the page and retry in a moment if the server is restarting.`,
        res.status
      );
    }
    throw new ApiError(`${fallbackError} (HTTP ${res.status})`, res.status);
  }

  if (!res.ok) {
    const serverMessage =
      typeof parsed === 'object' &&
      parsed !== null &&
      'error' in parsed &&
      typeof (parsed as { error?: unknown }).error === 'string'
        ? (parsed as { error: string }).error
        : fallbackError;
    const serverCode =
      typeof parsed === 'object' &&
      parsed !== null &&
      'code' in parsed &&
      typeof (parsed as { code?: unknown }).code === 'string'
        ? (parsed as { code: string }).code
        : undefined;
    throw new ApiError(serverMessage, res.status, serverCode);
  }

  return parsed as T;
}
