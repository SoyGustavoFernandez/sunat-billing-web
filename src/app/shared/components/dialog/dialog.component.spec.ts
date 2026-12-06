import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DialogComponent } from './dialog.component';

@Component({
  selector: 'app-dialog-host',
  imports: [DialogComponent],
  template: `
    <button id="opener" type="button" (click)="open.set(true)">Abrir</button>
    <app-dialog [open]="open()" heading="Título" (dismissed)="dismissals = dismissals + 1">
      <button id="first" type="button">Uno</button>
      <button id="middle" type="button">Dos</button>
      <button id="last" type="button">Tres</button>
    </app-dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class DialogHostComponent {
  readonly open = signal(false);
  dismissals = 0;
}

describe('DialogComponent', () => {
  let fixture: ComponentFixture<DialogHostComponent>;
  let host: HTMLElement;

  async function settle(): Promise<void> {
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve));
  }

  function find(id: string): HTMLElement {
    const element = host.querySelector<HTMLElement>(`#${id}`);
    if (!element) {
      throw new Error(`Missing #${id}`);
    }

    return element;
  }

  function dialog(): HTMLDialogElement {
    const element = host.querySelector('dialog');
    if (!element) {
      throw new Error('Missing dialog');
    }

    return element;
  }

  function press(target: HTMLElement, init: KeyboardEventInit): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  }

  async function openFromButton(): Promise<void> {
    find('opener').focus();
    find('opener').click();
    await settle();
  }

  beforeEach(async () => {
    fixture = TestBed.createComponent(DialogHostComponent);
    host = fixture.nativeElement as HTMLElement;
    document.body.append(host);
    await settle();
  });

  afterEach(() => {
    host.remove();
  });

  it('open_Requested_ShowsTheDialogWithItsHeadingAndFocusesTheFirstControl', async () => {
    await openFromButton();

    expect(dialog().open).toBe(true);
    expect(host.querySelector('h2')?.textContent).toBe('Título');
    expect(dialog().getAttribute('aria-labelledby')).toBe(host.querySelector('h2')?.id);
    expect(document.activeElement).toBe(find('first'));
  });

  it('keydown_EscapeInside_AsksToDismissWithoutClosingBySelf', async () => {
    await openFromButton();

    const event = press(find('middle'), { key: 'Escape' });

    expect(event.defaultPrevented).toBe(true);
    expect(fixture.componentInstance.dismissals).toBe(1);
    expect(dialog().open).toBe(true);
  });

  it('cancel_NativeCancelEvent_IsStoppedAndReportedAsDismissal', async () => {
    await openFromButton();
    const cancel = new Event('cancel', { cancelable: true });

    dialog().dispatchEvent(cancel);

    expect(cancel.defaultPrevented).toBe(true);
    expect(fixture.componentInstance.dismissals).toBe(1);
  });

  it('keydown_TabOnTheLastControl_WrapsToTheFirst', async () => {
    await openFromButton();
    find('last').focus();

    const event = press(find('last'), { key: 'Tab' });

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(find('first'));
  });

  it('keydown_ShiftTabOnTheFirstControl_WrapsToTheLast', async () => {
    await openFromButton();
    find('first').focus();

    const event = press(find('first'), { key: 'Tab', shiftKey: true });

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(find('last'));
  });

  it('keydown_TabInTheMiddle_IsLeftToTheBrowser', async () => {
    await openFromButton();
    find('middle').focus();

    const event = press(find('middle'), { key: 'Tab' });

    expect(event.defaultPrevented).toBe(false);
  });

  it('close_OpenSetToFalse_HidesTheDialogAndReturnsTheFocusToTheOpener', async () => {
    await openFromButton();

    fixture.componentInstance.open.set(false);
    await settle();

    expect(dialog().open).toBe(false);
    expect(document.activeElement).toBe(find('opener'));
  });
});
