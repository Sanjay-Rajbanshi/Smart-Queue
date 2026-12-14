import { inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { AuthTokenService } from './auth-token.service';

/**
 * Route guard integration point.
 * TODO: Enforce authentication & role checks once the auth workflow is implemented.
 */
export const authGuard: CanActivateFn = () => {
  inject(AuthTokenService);
  return true;
};

