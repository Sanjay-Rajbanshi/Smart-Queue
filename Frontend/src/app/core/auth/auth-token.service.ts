import { Injectable, signal } from '@angular/core';

/**
 * Minimal token state holder integration point.
 * Authentication login/refresh workflows will plug into this service later.
 */
@Injectable({ providedIn: 'root' })
export class AuthTokenService {
  private readonly tokenSignal = signal<string | null>(null);

  readonly token = this.tokenSignal.asReadonly();

  getAccessToken(): string | null {
    return this.tokenSignal();
  }

  setAccessToken(token: string | null): void {
    this.tokenSignal.set(token);
  }
}
