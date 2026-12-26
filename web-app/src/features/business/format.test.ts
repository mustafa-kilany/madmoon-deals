import { describe, expect, it } from 'vitest';
import { formatJOD } from '@app/lib/money';
import { budgetText, filsOf, fromJordanInput, jordanInput, kindOfName, relativeTime } from './format';
import { invitesOf, rfpSchema } from './schemas';

describe('business amounts and words', () => {
  it('reads JOD as typed into fils, never through a float sum', () => {
    expect(filsOf('98,400')).toBe(98_400_000);
    expect(filsOf('0.125')).toBe(125);
    expect(filsOf(' 1 000.5 ')).toBe(1_000_500);
    expect(filsOf('0')).toBeUndefined();
    expect(filsOf('1.2345')).toBeUndefined();
    expect(filsOf('-5')).toBeUndefined();
    expect(filsOf('abc')).toBeUndefined();
  });

  it('writes a budget as a range, an end, or nothing', () => {
    const words = { from: 'from', upTo: 'up to' };
    expect(budgetText(90_000_000, 110_000_000, 'en', words)).toBe(`${formatJOD(90_000_000, 'en')} – ${formatJOD(110_000_000, 'en')}`);
    expect(budgetText(null, 5_000_000, 'en', words)).toBe(`up to ${formatJOD(5_000_000, 'en')}`);
    expect(budgetText(null, null, 'en', words)).toBeUndefined();
  });

  it('says when, in either language', () => {
    const now = Date.parse('2027-01-14T12:00:00Z');
    expect(relativeTime('2027-01-20T12:00:00Z', now, 'en')).toBe('in 6 days');
    expect(relativeTime('2027-01-14T17:00:00Z', now, 'en')).toBe('in 5 hours');
    expect(relativeTime('2027-01-14T12:30:00Z', now, 'en')).toBe('in 30 minutes');
    expect(relativeTime('2027-01-20T12:00:00Z', now, 'ar')).toMatch(/6/);
  });

  it('reads and writes the deadline field in Jordan time, whatever the computer’s zone', () => {
    expect(fromJordanInput('2027-01-20T17:00')).toBe('2027-01-20T14:00:00.000Z');
    expect(fromJordanInput('')).toBe('');
    expect(fromJordanInput('20/01/2027')).toBe('');
    expect(jordanInput(Date.parse('2027-01-20T14:00:00Z'))).toBe('2027-01-20T17:00');
  });

  it('knows the kinds the server takes, by name, to help before uploading', () => {
    expect(kindOfName('RFP.PDF')).toBe('pdf');
    expect(kindOfName('Annex-A.xlsx')).toBe('excel');
    expect(kindOfName('Pitch.pptx')).toBe('powerpoint');
    expect(kindOfName('setup.exe')).toBeUndefined();
  });

  it('reads invited companies as 9-digit national numbers', () => {
    expect(invitesOf('200145873, 200145874\n200145873')).toEqual(['200145873', '200145874']);
    expect(invitesOf('20014587')).toBeUndefined();
  });

  it('asks for an invitation when the RFP is not open to all, and a budget the right way round', () => {
    const base = {
      title: 'Laptops',
      category: 'it',
      summary: 'Many laptops',
      details: '',
      budgetMin: '',
      budgetMax: '',
      deliveryPlace: 'Amman',
      closesAt: '2099-01-01T17:00',
      openToAll: true,
      invites: '',
    };
    expect(rfpSchema.safeParse(base).success).toBe(true);
    const closed = rfpSchema.safeParse({ ...base, openToAll: false });
    expect(closed.success ? [] : closed.error.issues.map(i => i.path[0])).toEqual(['invites']);
    const upside = rfpSchema.safeParse({ ...base, budgetMin: '500', budgetMax: '100' });
    expect(upside.success ? [] : upside.error.issues.map(i => i.message)).toEqual(['web.business.errors.budgetOrder']);
  });
});
