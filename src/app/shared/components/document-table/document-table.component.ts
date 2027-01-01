import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DocumentListItem } from '../../../core/api/models/document.model';
import { AmountPipe } from '../../format/amount.pipe';
import { CalendarDatePipe } from '../../format/calendar-date.pipe';
import { currencySymbol } from '../../format/currency-symbol';
import {
  DOCUMENT_TYPE_LABELS,
  ERROR_CATEGORY_LABELS,
  customerDocumentLabel,
} from '../../labels/document-labels';
import { DocumentStatusComponent } from '../document-status/document-status.component';

// Answer of SUNAT for a document without remarks
const ACCEPTED_CODE = '0';

/** Documents in rows of two lines, each one becomes a compact block on narrow screens. */
@Component({
  selector: 'app-document-table',
  imports: [RouterLink, AmountPipe, CalendarDatePipe, DocumentStatusComponent],
  templateUrl: './document-table.component.html',
  styleUrl: './document-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentTableComponent {
  readonly items = input.required<readonly DocumentListItem[]>();
  // Id of the heading that names the table
  readonly labelledBy = input.required<string>();
  readonly busy = input(false);

  protected readonly typeLabels = DOCUMENT_TYPE_LABELS;
  protected readonly customerLabel = customerDocumentLabel;
  protected readonly symbol = currencySymbol;

  /** What explains a status that is not a plain acceptance. */
  protected reason(item: DocumentListItem): string {
    if (item.sunatCode !== null && item.sunatCode !== ACCEPTED_CODE) {
      return `Código ${item.sunatCode}`;
    }

    return item.errorCategory === null ? '' : ERROR_CATEGORY_LABELS[item.errorCategory];
  }
}
