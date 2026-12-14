# SmartQueue Frontend (Angular + TypeScript Foundation)

Minimal standalone-component Angular foundation ready for incremental feature development.

## Structure

- **`src/environments/`**: Environment-specific API configuration (`environment.ts`, `environment.development.ts`).
- **`src/app/core/`**: `API_CONFIG`, `ApiClientService`, `HealthApiService`, `AuthTokenService` / `authInterceptor` / `authGuard` integration points, and `errorInterceptor`.
- **`src/app/shared/`**: Base `HealthStatusResponse` model and `PlaceholderPage` route component.
- **`src/app/layouts/app-shell/`**: Minimal application shell (`AppShell`) with placeholder navigation.
- **`src/app/app.routes.ts`**: Lazy-loaded placeholder routes (`/dashboard`, `/queues`, `/counters`, `/walk-ins`, `/admin`, `/display`).

## Commands

```powershell
# Dev server (proxies /api -> http://localhost:5287)
npm start

# Build
npm run build

# Unit tests (Vitest)
npm test -- --watch=false
```
