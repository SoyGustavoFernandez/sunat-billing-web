export type HealthState = 'Healthy' | 'Unhealthy';

export interface HealthReport {
  readonly status: HealthState;
}
