import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Signature of Kompila, the same in all its products. */
@Component({
  selector: 'app-kompila-footer',
  template: `
    <footer>
      <span>© {{ year }} Facturación SUNAT</span>
      <a href="https://kompila.pe" target="_blank" rel="noopener">
        <img src="/brand/kompi.webp" width="24" height="24" alt="" />
        Desarrollado por Kompila
      </a>
    </footer>
  `,
  styleUrl: './kompila-footer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KompilaFooterComponent {
  protected readonly year = new Date().getFullYear();
}
