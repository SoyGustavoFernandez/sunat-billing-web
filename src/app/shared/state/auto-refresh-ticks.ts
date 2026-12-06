import {
  EMPTY,
  Observable,
  combineLatest,
  distinctUntilChanged,
  fromEvent,
  interval,
  map,
  startWith,
  switchMap,
} from 'rxjs';

/** Emits every N seconds while N is above zero and the tab is visible. */
export function autoRefreshTicks(
  seconds: Observable<number>,
  document: Document,
): Observable<number> {
  const visible = fromEvent(document, 'visibilitychange').pipe(
    startWith(null),
    map(() => document.visibilityState !== 'hidden'),
    distinctUntilChanged(),
  );

  return combineLatest([seconds, visible]).pipe(
    switchMap(([every, isVisible]) => (every > 0 && isVisible ? interval(every * 1000) : EMPTY)),
  );
}
