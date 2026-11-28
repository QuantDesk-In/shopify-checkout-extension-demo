// @vitest-environment jsdom
/// <reference types="@shopify/ui-extensions/customer-account.order-status.block.render" />
import {setUpExtension} from '@shopify/ui-extensions-tester';
import {createCartLine} from '@shopify/ui-extensions-tester/customer-account';
import {expect, test} from 'vitest';

type Settings = Record<string, string | number | boolean | undefined>;

function setUp(settings: Settings = {}) {
  const extension = setUpExtension('customer-account.order-status.block.render');
  extension.shopify.settings.value = {
    support_url: undefined,
    show_reorder: undefined,
    ...settings,
  };
  extension.shopify.shop.storefrontUrl = 'https://example.com';
  extension.shopify.order.value = {
    id: 'gid://shopify/Order/1',
    name: '#1001',
    confirmationNumber: 'KJ5WQ2XLM',
    processedAt: '2026-11-20T15:04:05Z',
  };
  extension.shopify.lines.value = [
    createCartLine({
      quantity: 2,
      merchandise: {
        type: 'variant',
        id: 'gid://shopify/ProductVariant/4401',
        title: 'Natural',
        selectedOptions: [],
        product: {id: 'gid://shopify/Product/901', vendor: 'Demo', productType: 'Bag'},
        requiresShipping: true,
      },
    }),
  ];
  return extension;
}

const hrefs = () =>
  [...document.body.querySelectorAll('s-button')].map((button) =>
    button.getAttribute('href'),
  );

test('links to a prefilled cart and the support page', async () => {
  using extension = setUp({support_url: '/pages/contact'});
  await extension.render();

  expect(hrefs()).toEqual([
    'https://example.com/cart/4401:2',
    'https://example.com/pages/contact?order=%231001',
  ]);
});

test('hides the reorder button when the merchant turns it off', async () => {
  using extension = setUp({support_url: '/pages/contact', show_reorder: false});
  await extension.render();

  expect(hrefs()).toEqual(['https://example.com/pages/contact?order=%231001']);
});

test('renders nothing when there is nothing to offer', async () => {
  using extension = setUp({show_reorder: false});
  await extension.render();

  expect(document.body.querySelector('s-section')).toBeNull();
});
