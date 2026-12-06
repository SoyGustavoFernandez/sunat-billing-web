import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { ApiError } from '../../core/errors/api-error';
import { RemoteData } from './remote-data';

describe('RemoteData', () => {
  function create(): RemoteData<string> {
    return TestBed.runInInjectionContext(() => new RemoteData<string>());
  }

  it('load_Pending_SetsLoadingWithoutValue', () => {
    const data = create();

    data.load(new Subject<string>());

    expect(data.loading()).toBe(true);
    expect(data.value()).toBeNull();
    expect(data.error()).toBeNull();
  });

  it('load_Answer_SetsTheValueAndStopsLoading', () => {
    const data = create();
    const request = new Subject<string>();

    data.load(request);
    request.next('rows');

    expect(data.value()).toBe('rows');
    expect(data.loading()).toBe(false);
  });

  it('load_NewRequest_CancelsThePreviousOne', () => {
    const data = create();
    const first = new Subject<string>();
    const second = new Subject<string>();

    data.load(first);
    data.load(second);
    first.next('stale');
    second.next('fresh');

    expect(first.observed).toBe(false);
    expect(data.value()).toBe('fresh');
  });

  it('load_Failure_ClearsTheOldValueAndKeepsTheError', () => {
    const data = create();
    const first = new Subject<string>();
    data.load(first);
    first.next('old');
    const second = new Subject<string>();

    data.load(second);
    second.error(new ApiError({ status: 500 }));

    expect(data.value()).toBeNull();
    expect(data.error()?.kind).toBe('server');
    expect(data.loading()).toBe(false);
  });

  it('load_AfterFailure_ForgetsTheError', () => {
    const data = create();
    const failing = new Subject<string>();
    data.load(failing);
    failing.error(new ApiError({ status: 500 }));

    data.load(new Subject<string>());

    expect(data.error()).toBeNull();
    expect(data.loading()).toBe(true);
  });

  it('clear_PendingRequest_CancelsItAndForgetsEverything', () => {
    const data = create();
    const request = new Subject<string>();
    data.load(request);

    data.clear();
    request.next('late');

    expect(request.observed).toBe(false);
    expect(data.value()).toBeNull();
    expect(data.loading()).toBe(false);
    expect(data.error()).toBeNull();
  });
});
