import { describe, expect, it } from 'vitest';
import { isPlaceholderName, needsRealName } from './profile-name';

describe('profile-name placeholder detection', () => {
  it('flags auto-generated user_* and empty names as placeholders', () => {
    expect(isPlaceholderName('user_1793666163753')).toBe(true);
    expect(isPlaceholderName('user_2AbCdEf123')).toBe(true);
    expect(isPlaceholderName('user 1793666163')).toBe(true);
    expect(isPlaceholderName('temp')).toBe(true);
    expect(isPlaceholderName('   ')).toBe(true);
    expect(isPlaceholderName(null)).toBe(true);
    expect(isPlaceholderName(undefined)).toBe(true);
  });

  it('accepts real student names', () => {
    expect(isPlaceholderName('Alice')).toBe(false);
    expect(isPlaceholderName('Kafiswe Chimputu')).toBe(false);
    expect(isPlaceholderName('Chanda Mulenga')).toBe(false);
  });

  it('requires real name when both name and firstName are missing or placeholders', () => {
    expect(needsRealName({ name: null, firstName: null, email: 'user_1793666163753@temp.com' })).toBe(true);
    expect(needsRealName({ name: 'user_1793666163753', firstName: 'user_1793666163753' })).toBe(true);
    expect(needsRealName({ name: 'Alice Banda', firstName: null })).toBe(false);
    expect(needsRealName({ name: null, firstName: 'Alice' })).toBe(false);
    expect(needsRealName({ name: 'Alice Banda', firstName: 'Alice' })).toBe(false);
  });
});
