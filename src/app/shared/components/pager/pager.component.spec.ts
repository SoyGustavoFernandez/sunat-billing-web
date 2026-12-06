import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PagerComponent } from './pager.component';

describe('PagerComponent', () => {
  let fixture: ComponentFixture<PagerComponent>;
  let host: HTMLElement;
  let pages: number[];
  let sizes: number[];

  async function show(page: number, pageSize: number, total: number): Promise<void> {
    fixture = TestBed.createComponent(PagerComponent);
    fixture.componentRef.setInput('page', page);
    fixture.componentRef.setInput('pageSize', pageSize);
    fixture.componentRef.setInput('total', total);
    pages = [];
    sizes = [];
    fixture.componentInstance.pageChange.subscribe((value) => pages.push(value));
    fixture.componentInstance.pageSizeChange.subscribe((value) => sizes.push(value));
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  function button(label: string): HTMLButtonElement {
    const found = [...host.querySelectorAll('button')].find(
      (candidate) => candidate.textContent.trim() === label,
    );
    if (!found) {
      throw new Error(`Missing button ${label}`);
    }

    return found;
  }

  it('summary_MiddlePage_ShowsTheRangeAndThePageCount', async () => {
    await show(2, 20, 45);

    expect(host.textContent).toContain('21–40 de 45');
    expect(host.textContent).toContain('Página 2 de 3');
  });

  it('summary_LastPage_EndsAtTheTotal', async () => {
    await show(3, 20, 45);

    expect(host.textContent).toContain('41–45 de 45');
  });

  it('summary_NoResults_SaysSo', async () => {
    await show(1, 20, 0);

    expect(host.textContent).toContain('Sin resultados');
    expect(host.textContent).toContain('Página 1 de 1');
  });

  it('summary_PageBeyondTheEnd_SaysItIsOutOfRange', async () => {
    await show(9, 20, 45);

    expect(host.textContent).toContain('Página fuera de rango (45 resultados)');
  });

  it('buttons_FirstPage_DisablesPreviousOnly', async () => {
    await show(1, 20, 45);

    expect(button('Anterior').disabled).toBe(true);
    expect(button('Siguiente').disabled).toBe(false);
  });

  it('buttons_LastPage_DisablesNextOnly', async () => {
    await show(3, 20, 45);

    expect(button('Anterior').disabled).toBe(false);
    expect(button('Siguiente').disabled).toBe(true);
  });

  it('click_NextAndPrevious_EmitTheNeighbourPages', async () => {
    await show(2, 20, 45);

    button('Siguiente').click();
    button('Anterior').click();

    expect(pages).toEqual([3, 1]);
  });

  it('click_PreviousBeyondTheEnd_GoesBackToTheLastRealPage', async () => {
    await show(9, 20, 45);

    button('Anterior').click();

    expect(pages).toEqual([3]);
  });

  it('change_PageSize_EmitsTheNumber', async () => {
    await show(1, 20, 200);
    const select = host.querySelector('select');
    if (!select) {
      throw new Error('Missing page size selector');
    }

    select.value = '50';
    select.dispatchEvent(new Event('change'));

    expect(sizes).toEqual([50]);
    expect([...select.options].map((option) => option.value)).toEqual(['20', '50', '100']);
  });
});
