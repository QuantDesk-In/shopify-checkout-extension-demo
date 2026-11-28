import {describe, expect, it} from 'vitest';

import {
  DEFAULT_OPTIONS,
  MAX_OPTIONS,
  buildSurveyAnswer,
  parseOptions,
  parseQuestion,
  slugify,
} from '../src/logic';

describe('slugify', () => {
  it('lowercases, strips accents and joins words with underscores', () => {
    expect(slugify('  Instagram or Facebook ')).toBe('instagram_or_facebook');
    expect(slugify('Café / Blog')).toBe('cafe_blog');
    expect(slugify('TV & Radio!')).toBe('tv_radio');
  });
});

describe('parseOptions', () => {
  it('uses the default list when the setting is empty', () => {
    expect(parseOptions(undefined).map((o) => o.label)).toEqual(DEFAULT_OPTIONS);
    expect(parseOptions('  \n ')).toHaveLength(DEFAULT_OPTIONS.length);
  });

  it('reads one answer per line and skips blanks and duplicates', () => {
    expect(parseOptions('Google\r\n\nPodcast\n google \nNewsletter')).toEqual([
      {value: 'google', label: 'Google'},
      {value: 'podcast', label: 'Podcast'},
      {value: 'newsletter', label: 'Newsletter'},
    ]);
  });

  it('keeps labels without Latin characters', () => {
    expect(parseOptions('友人の紹介')).toEqual([
      {value: '友人の紹介', label: '友人の紹介'},
    ]);
  });

  it('caps the list', () => {
    const raw = Array.from({length: 12}, (_, i) => `Answer ${i}`).join('\n');
    expect(parseOptions(raw)).toHaveLength(MAX_OPTIONS);
  });
});

describe('parseQuestion', () => {
  it('returns undefined for missing or blank values', () => {
    expect(parseQuestion(undefined)).toBeUndefined();
    expect(parseQuestion('   ')).toBeUndefined();
    expect(parseQuestion(' Where did you find us? ')).toBe('Where did you find us?');
  });
});

describe('buildSurveyAnswer', () => {
  it('builds the payload the web pixel forwards', () => {
    expect(
      buildSurveyAnswer({
        orderId: 'gid://shopify/Order/1001',
        question: 'How did you hear about us?',
        option: {value: 'podcast', label: 'Podcast'},
      }),
    ).toEqual({
      order_id: 'gid://shopify/Order/1001',
      question: 'How did you hear about us?',
      answer: 'podcast',
      answer_label: 'Podcast',
    });
  });
});
