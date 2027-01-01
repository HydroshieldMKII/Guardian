/**
 * Utility types for error handling
 */

export interface HttpError extends Error {
  statusCode?: number;
  statusMessage?: string;
  code?: string;
  response?: string;
  responseCode?: number;
  command?: string;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function asHttpError(error: unknown): HttpError {
  return error instanceof Error ? error : new Error(String(error));
}
