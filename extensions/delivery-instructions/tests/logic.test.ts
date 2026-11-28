import {describe, expect, it} from 'vitest';

import {
  DEFAULT_MAX_LENGTH,
  giftChange,
  isTooLong,
  METAFIELDS,
  normalizeText,
  parseSettings,
  textChange,
} from '../src/logic';

describe('parseSettings', () => {
  it('falls back to defaults when the merchant has not saved settings', () => {
    expect(parseSettings({})).toEqual({
      label: undefined,
      maxLength: DEFAULT_MAX_LENGTH,
      showGiftOption: true,
    });
  });

  it('uses a trimmed custom label and ignores a blank one', () => {
    expect(parseSettings({instructions_label: '  Notes for the driver '}).label).toBe(
      'Notes for the driver',
    );
    expect(parseSettings({instructions_label: '   '}).label).toBeUndefined();
  });

  it('clamps the character limit to 20..500', () => {
    expect(parseSettings({max_length: 5}).maxLength).toBe(20);
    expect(parseSettings({max_length: 9000}).maxLength).toBe(500);
    expect(parseSettings({max_length: 120}).maxLength).toBe(120);
    expect(parseSettings({max_length: '80'}).maxLength).toBe(80);
  });

  it('ignores a character limit that is not a number', () => {
    expect(parseSettings({max_length: 'abc'}).maxLength).toBe(DEFAULT_MAX_LENGTH);
    expect(parseSettings({max_length: ''}).maxLength).toBe(DEFAULT_MAX_LENGTH);
    expect(parseSettings({max_length: true}).maxLength).toBe(DEFAULT_MAX_LENGTH);
  });

  it('hides the gift option only when it is explicitly off', () => {
    expect(parseSettings({show_gift_option: false}).showGiftOption).toBe(false);
    expect(parseSettings({show_gift_option: true}).showGiftOption).toBe(true);
  });
});

describe('normalizeText', () => {
  it('trims and collapses blank lines', () => {
    expect(normalizeText('  Leave at the back door  \r\n\r\n\r\n\r\nRing twice  ')).toBe(
      'Leave at the back door\n\nRing twice',
    );
  });

  it('returns an empty string for whitespace', () => {
    expect(normalizeText(' \n\t \n')).toBe('');
  });
});

describe('isTooLong', () => {
  it('counts characters, not UTF-16 units', () => {
    expect(isTooLong('café', 4)).toBe(false);
    expect(isTooLong('日本語です', 5)).toBe(false);
    expect(isTooLong('\u{1F381}\u{1F381}', 2)).toBe(false);
    expect(isTooLong('abcdef', 5)).toBe(true);
  });
});

describe('metafield changes', () => {
  it('writes text to the app namespace', () => {
    expect(textChange(METAFIELDS.instructions, 'Gate code 4411')).toEqual({
      type: 'updateCartMetafield',
      metafield: {
        namespace: '$app',
        key: 'delivery_instructions',
        type: 'multi_line_text_field',
        value: 'Gate code 4411',
      },
    });
  });

  it('removes the metafield when the text is cleared', () => {
    expect(textChange(METAFIELDS.giftMessage, '')).toEqual({
      type: 'removeCartMetafield',
      namespace: '$app',
      key: 'gift_message',
    });
  });

  it('stores the gift flag as a boolean metafield', () => {
    expect(giftChange(true)).toMatchObject({
      metafield: {key: 'gift', type: 'boolean', value: 'true'},
    });
    expect(giftChange(false)).toMatchObject({metafield: {value: 'false'}});
  });
});
