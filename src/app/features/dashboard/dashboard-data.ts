import { DocumentListItem } from '../../core/api/models/document.model';
import { Overview } from '../../core/api/models/overview.model';
import { Page } from '../../core/api/models/page.model';

/** Everything one refresh of the dashboard reads. */
export interface DashboardData {
  readonly overview: Overview;
  readonly recent: Page<DocumentListItem>;
  readonly failed: Page<DocumentListItem>;
}
