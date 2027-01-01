import {
  readBoundedText,
  readDate,
  readFilledText,
} from '@/modules/config/services/import-field-readers';

describe('import field readers', () => {
  it('rejects blank text where a value is required', () => {
    expect(readFilledText('   ')).toMatchObject({ ok: false });
  });

  it('accepts text within the length limit', () => {
    expect(readBoundedText(3)('abc')).toEqual({ ok: true, value: 'abc' });
  });

  it('rejects a date that is not a string', () => {
    expect(readDate(42)).toMatchObject({ ok: false });
  });
});
