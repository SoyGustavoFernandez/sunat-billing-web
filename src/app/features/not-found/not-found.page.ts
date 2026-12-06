import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `
    <header class="page-header">
      <h1 class="page-header__title">Página no encontrada</h1>
    </header>
    <p><a routerLink="/dashboard">Volver al panel</a></p>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundPage {}
