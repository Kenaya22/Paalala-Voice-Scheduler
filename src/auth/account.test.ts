import { describe, expect, it } from 'vitest';
import { hashPassword, initials, passwordStrength, validateSignUp } from './account';

describe('account helpers', () => {
  it('hashes the same password + salt the same way, and differently otherwise', async () => {
    const a = await hashPassword('Paalala#2026');
    const b = await hashPassword('Paalala#2026', a.salt);
    const c = await hashPassword('paalala#2026', a.salt);
    expect(b.hash).toBe(a.hash);
    expect(c.hash).not.toBe(a.hash);
    expect(a.hash).toHaveLength(64);
  });
  it('validates sign-up fields', () => {
    const ok = { name: 'Andrea', email: 'a@b.co', password: 'abcdefgh', confirm: 'abcdefgh' };
    expect(validateSignUp(ok)).toBeNull();
    expect(validateSignUp({ ...ok, name: ' ' })).toMatch(/pangalan/);
    expect(validateSignUp({ ...ok, email: 'nope' })).toMatch(/email/);
    expect(validateSignUp({ ...ok, password: 'short', confirm: 'short' })).toMatch(/8/);
    expect(validateSignUp({ ...ok, confirm: 'different' })).toMatch(/magkapareho/);
  });
  it('rates password strength', () => {
    expect(passwordStrength('abc')).toBe(0);
    expect(passwordStrength('abcdefgh')).toBe(1);
    expect(passwordStrength('Abcdefgh')).toBe(2);
    expect(passwordStrength('Abcdef1!')).toBe(3);
  });
  it('makes initials', () => {
    expect(initials('Andrea Santos')).toBe('AS');
    expect(initials('kenaya')).toBe('K');
  });
});
