import { HttpContextToken } from '@angular/common/http';

/** The caller shows the error itself: no notification and no automatic logout. */
export const SKIP_ERROR_HANDLING = new HttpContextToken<boolean>(() => false);
