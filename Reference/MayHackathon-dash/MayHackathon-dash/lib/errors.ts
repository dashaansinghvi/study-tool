import { NextResponse } from 'next/server';

export type ApiErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'bad_request'
  | 'not_configured'
  | 'upstream_failed'
  | 'conflict'
  | 'internal';

export type ApiErrorBody = {
  error: {
    code: ApiErrorCode;
    message: string;
    retryable?: boolean;
    details?: unknown;
  };
};

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  bad_request: 400,
  not_configured: 503,
  upstream_failed: 502,
  conflict: 409,
  internal: 500,
};

export function apiError(
  code: ApiErrorCode,
  message: string,
  opts: { retryable?: boolean; details?: unknown; status?: number } = {},
): NextResponse<ApiErrorBody> {
  const status = opts.status ?? STATUS_BY_CODE[code];
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(opts.retryable !== undefined && { retryable: opts.retryable }),
        ...(opts.details !== undefined && { details: opts.details }),
      },
    },
    { status },
  );
}

export class ServiceError extends Error {
  constructor(
    public code: Extract<ApiErrorCode, 'not_configured' | 'upstream_failed' | 'bad_request'>,
    message: string,
    public details?: unknown,
    public retryable = false,
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}

export function serviceErrorToResponse(err: unknown): NextResponse<ApiErrorBody> {
  if (err instanceof ServiceError) {
    return apiError(err.code, err.message, { retryable: err.retryable, details: err.details });
  }
  return apiError('internal', 'Unexpected server error.', {
    details: err instanceof Error ? err.message : String(err),
  });
}
