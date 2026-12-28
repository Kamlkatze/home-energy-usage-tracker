function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getResponse(error: unknown): Record<string, unknown> | null {
  if (!isRecord(error) || !isRecord(error.response)) {
    return null;
  }
  return error.response;
}

/** Returns only string detail values that are safe to render directly. */
export function getApiErrorDetail(error: unknown): string | null {
  const response = getResponse(error);
  if (!response || !isRecord(response.data)) {
    return null;
  }

  const detail = response.data.detail;
  return typeof detail === 'string' && detail.length > 0 ? detail : null;
}

/**
 * Keeps API details and network Error messages while using the German fallback
 * for validation arrays, object details, and other unknown response shapes.
 */
export function getApiErrorMessage(error: unknown, fallback: string): string {
  const detail = getApiErrorDetail(error);
  if (detail !== null) {
    return detail;
  }
  if (error instanceof Error && getResponse(error) === null && error.message) {
    return error.message;
  }
  return fallback;
}

export function hasApiStatus(error: unknown, status: number): boolean {
  return getResponse(error)?.status === status;
}
