import {describe, expect, it} from 'vitest';

import {buildReorderUrl, buildSupportUrl, numericId} from '../src/logic';

const line = (id: number, quantity: number) => ({
  quantity,
  merchandise: {id: `gid://shopify/ProductVariant/${id}`},
});

describe('numericId', () => {
  it('extracts the number from a variant GID', () => {
    expect(numericId('gid://shopify/ProductVariant/44012345')).toBe('44012345');
  });

  it('rejects other resource types', () => {
    expect(numericId('gid://shopify/Product/1')).toBeUndefined();
    expect(numericId('44012345')).toBeUndefined();
  });
});

describe('buildReorderUrl', () => {
  it('builds a cart permalink', () => {
    expect(
      buildReorderUrl('https://example.com/', [line(111, 2), line(222, 1)]),
    ).toBe('https://example.com/cart/111:2,222:1');
  });

  it('merges lines for the same variant', () => {
    expect(buildReorderUrl('https://example.com', [line(111, 1), line(111, 3)])).toBe(
      'https://example.com/cart/111:4',
    );
  });

  it('skips lines it cannot reorder', () => {
    expect(
      buildReorderUrl('https://example.com', [
        line(111, 0),
        {quantity: 1, merchandise: {id: 'gid://shopify/Product/9'}},
      ]),
    ).toBeUndefined();
  });

  it('needs a storefront URL', () => {
    expect(buildReorderUrl(undefined, [line(111, 1)])).toBeUndefined();
  });
});

describe('buildSupportUrl', () => {
  it('returns undefined when no support page is set', () => {
    expect(buildSupportUrl(undefined, 'https://example.com', '#1001')).toBeUndefined();
    expect(buildSupportUrl('  ', 'https://example.com', '#1001')).toBeUndefined();
  });

  it('resolves a store path and adds the order name', () => {
    expect(buildSupportUrl('/pages/contact', 'https://example.com', '#1001')).toBe(
      'https://example.com/pages/contact?order=%231001',
    );
  });

  it('keeps an absolute URL and its query string', () => {
    expect(
      buildSupportUrl('https://help.example.com/new?topic=orders', undefined, '#1001'),
    ).toBe('https://help.example.com/new?topic=orders&order=%231001');
  });

  it('rejects non-http links', () => {
    expect(buildSupportUrl('javascript:alert(1)', 'https://example.com', '#1')).toBeUndefined();
    expect(buildSupportUrl('/pages/contact', undefined, '#1')).toBeUndefined();
  });
});
