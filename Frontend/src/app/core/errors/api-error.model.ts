/** RFC 7807 ProblemDetails envelope returned by Backend ApiExceptionHandler. */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errorCode?: string;
  traceId?: string;
  errors?: Record<string, string[]>;
}

/** Normalized client-side API error consumed by UI state panels and toasts. */
export interface NormalizedApiError {
  status: number;
  errorCode: string;
  title: string;
  detail: string;
  traceId?: string;
  validationErrors?: Record<string, string[]>;
}
