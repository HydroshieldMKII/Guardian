import { toStoredValue } from '@/modules/config/services/setting-values';

describe('toStoredValue', () => {
  it('stores an object as JSON', () => {
    expect(toStoredValue({ a: 1 })).toBe('{"a":1}');
  });

  it('stores null as text', () => {
    expect(toStoredValue(null)).toBe('null');
  });
});
