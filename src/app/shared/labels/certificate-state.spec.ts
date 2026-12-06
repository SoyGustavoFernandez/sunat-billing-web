import { certificateState } from './certificate-state';

describe('certificateState', () => {
  it.each([
    [{ daysRemaining: null }, 'badge--critical', 'Sin certificado'],
    [{ daysRemaining: -3 }, 'badge--critical', 'Vencido'],
    // The flag wins over the sign: zero days may already be expired
    [{ daysRemaining: 0, isExpired: true }, 'badge--critical', 'Vencido'],
    [{ daysRemaining: 0, isExpired: false }, 'badge--warning', 'Vence hoy'],
    [{ daysRemaining: 90, isValid: false }, 'badge--critical', 'No vigente'],
    [{ daysRemaining: 29, isValid: true }, 'badge--warning', 'Vence en 29 días'],
    [{ daysRemaining: 30 }, 'badge--success', 'Vigente (30 días)'],
  ])('certificateState_Facts_PicksColourAndText %o', (facts, badge, label) => {
    expect(certificateState(facts)).toEqual({ badge, label });
  });
});
