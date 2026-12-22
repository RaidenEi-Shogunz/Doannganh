import { tokenLifetimeSeconds } from './jwt.config';

describe('JWT expiry', () => {
  it('defaults to eight hours in seconds', () => {
    expect(tokenLifetimeSeconds()).toBe(28800);
  });
  it.each([['30s', 30], ['15m', 900], ['8h', 28800], ['1d', 86400]] as const)(
    'converts %s to seconds', (value, seconds) => {
      expect(tokenLifetimeSeconds(value)).toBe(seconds);
    },
  );
  it.each(['', '0h', '-1m', '30000', '2x', '7h30m', '999999999999999d'])(
    'rejects an ambiguous or unsafe value %s', value => {
      expect(() => tokenLifetimeSeconds(value)).toThrow('JWT_EXPIRES_IN');
    },
  );
});
