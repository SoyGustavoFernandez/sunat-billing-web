import { CanDeactivateFn } from '@angular/router';

export interface LeaveCheck {
  canLeave(): boolean | Promise<boolean>;
}

/** Lets a screen holding a one time value ask before it is left. */
export const leaveGuard: CanDeactivateFn<LeaveCheck> = (component) => component.canLeave();
