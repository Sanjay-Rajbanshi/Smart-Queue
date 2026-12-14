import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { HealthStatusResponse } from '../../shared/models/health.model';
import { ApiClientService } from './api-client.service';

@Injectable({ providedIn: 'root' })
export class HealthApiService {
  private readonly api = inject(ApiClientService);

  getHealth(): Observable<HealthStatusResponse> {
    return this.api.get<HealthStatusResponse>('/health');
  }
}

