// Error codes for Plex connection and configuration issues
export enum PlexErrorCode {
  // Configuration errors
  NOT_CONFIGURED = 'PLEX_NOT_CONFIGURED',
  INVALID_CONFIG = 'PLEX_INVALID_CONFIG',

  // Network connection errors
  CONNECTION_REFUSED = 'PLEX_CONNECTION_REFUSED',
  CONNECTION_TIMEOUT = 'PLEX_CONNECTION_TIMEOUT',
  NETWORK_ERROR = 'PLEX_NETWORK_ERROR',

  // Authentication errors
  AUTH_FAILED = 'PLEX_AUTH_FAILED',
  INVALID_TOKEN = 'PLEX_INVALID_TOKEN',
  UNAUTHORIZED = 'PLEX_UNAUTHORIZED',

  // SSL/TLS errors
  SSL_ERROR = 'PLEX_SSL_ERROR',
  CERT_ERROR = 'PLEX_CERT_ERROR',

  // Server errors
  SERVER_ERROR = 'PLEX_SERVER_ERROR',
  NOT_FOUND = 'PLEX_NOT_FOUND',

  // Generic errors
  UNKNOWN_ERROR = 'PLEX_UNKNOWN_ERROR',
  REQUEST_FAILED = 'PLEX_REQUEST_FAILED',
}

// Structured error response interface
export interface PlexErrorResponse {
  success: false;
  errorCode: PlexErrorCode;
  message: string;
  details?: string;
}

// Success response interface
export interface PlexSuccessResponse {
  success: true;
  message?: string;
  data?: unknown;
}

// Union type for all responses
export type PlexResponse = PlexSuccessResponse | PlexErrorResponse;

// Helper function to create error responses
export function createPlexError(
  errorCode: PlexErrorCode,
  message: string,
  details?: string,
): PlexErrorResponse {
  return {
    success: false,
    errorCode,
    message,
    details,
  };
}

// Helper function to create success responses
export function createPlexSuccess(
  message?: string,
  data?: unknown,
): PlexSuccessResponse {
  return {
    success: true,
    message,
    data,
  };
}
