const SYMBOLS: Readonly<Record<string, string>> = { PEN: 'S/', USD: 'US$' };

/** Symbol people read on a Peruvian document, other currencies keep their code. */
export function currencySymbol(currency: string): string {
  return SYMBOLS[currency] ?? currency;
}
