import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-placeholder-page',
  template: `
    <section class="sq-card">
      <h1 class="sq-title">{{ title }}</h1>
      <p class="sq-muted">{{ description }}</p>
    </section>
  `,
  styles: `
    .sq-title {
      font-size: 1.25rem;
      color: var(--sq-navy-900);
      margin-bottom: 0.4rem;
    }
  `,
})
export class PlaceholderPage {
  private readonly data = inject(ActivatedRoute).snapshot.data;

  protected readonly title = (this.data['title'] as string) ?? 'SmartQueue Module';
  protected readonly description =
    (this.data['description'] as string) ?? 'Module scaffold ready for feature implementation.';
}
