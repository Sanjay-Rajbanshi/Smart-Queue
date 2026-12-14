import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { NormalizedApiError, ProblemDetails } from './api-error.model';

export function normalizeHttpError(error: HttpErrorResponse): NormalizedApiError {
  if (error.status === 0) {
    return {
      status: 0,
      errorCode: 'NETWORK_ERROR',
      title: 'Network Unavailable',
      detail: 'Unable to reach the SmartQueue API.',
    };
  }

  const body = (error.error ?? {}) as ProblemDetails;
  return {
    status: error.status,
    errorCode: body.errorCode ?? `HTTP_${error.status}`,
    title: body.title ?? error.statusText ?? 'Request Failed',
    detail: body.detail ?? 'An error occurred while processing the request.',
    traceId: body.traceId,
    validationErrors: body.errors,
  };
}

export const errorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        return throwError(() => normalizeHttpError(error));
      }
      return throwError(() => error);
    }),
  );

