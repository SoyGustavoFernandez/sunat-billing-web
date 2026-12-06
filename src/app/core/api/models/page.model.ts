/** Paged list: page starts at 1 and the API clamps pageSize to 100. */
export interface Page<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
}

export interface PageQuery {
  readonly page?: number;
  readonly pageSize?: number;
}
