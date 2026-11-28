// @vitest-environment jsdom
/// <reference types="@shopify/ui-extensions/purchase.checkout.shipping-option-list.render-after" />
import {setUpExtension} from '@shopify/ui-extensions-tester';
import {createResult} from '@shopify/ui-extensions-tester/checkout';
import {fireEvent, waitFor} from '@testing-library/preact';
import {expect, test, vi} from 'vitest';

const TARGET = 'purchase.checkout.shipping-option-list.render-after';

type Settings = Record<string, string | number | boolean | undefined>;

// The mock throws when code reads a key it doesn't have, so every setting is
// listed. Undefined is what a fresh install returns before the merchant saves.
function setUp(settings: Settings = {}) {
  const extension = setUpExtension(TARGET);
  extension.shopify.settings.value = {
    instructions_label: undefined,
    max_length: undefined,
    show_gift_option: undefined,
    ...settings,
  };
  return extension;
}

test('renders the default label and gift option', async () => {
  using extension = setUp();
  await extension.render();

  const field = document.body.querySelector('s-text-area')!;
  expect(field.getAttribute('label')).toBe('instructionsLabel');
  expect(document.body.querySelector('s-checkbox')).not.toBeNull();
});

test('uses the label and limit from the extension settings', async () => {
  using extension = setUp({
    instructions_label: 'Notes for the driver',
    max_length: 80,
    show_gift_option: false,
  });
  await extension.render();

  const field = document.body.querySelector('s-text-area')!;
  expect(field.getAttribute('label')).toBe('Notes for the driver');
  expect(field.getAttribute('maxlength')).toBe('80');
  expect(document.body.querySelector('s-checkbox')).toBeNull();
});

test('renders nothing when the cart cannot take metafields', async () => {
  using extension = setUp();
  extension.shopify.instructions.value.metafields.canSetCartMetafields = false;
  await extension.render();

  expect(document.body.querySelector('s-text-area')).toBeNull();
});

test('saves trimmed instructions to a cart metafield', async () => {
  using extension = setUp();
  const applyMetafieldChange = vi
    .fn()
    .mockResolvedValue(createResult('applyMetafieldChange'));
  extension.shopify.applyMetafieldChange = applyMetafieldChange;
  await extension.render();

  const field = document.body.querySelector('s-text-area')!;
  field.value = '  Leave with the concierge  ';
  fireEvent.change(field);

  await waitFor(() => {
    expect(applyMetafieldChange).toHaveBeenCalledWith({
      type: 'updateCartMetafield',
      metafield: {
        namespace: '$app',
        key: 'delivery_instructions',
        type: 'multi_line_text_field',
        value: 'Leave with the concierge',
      },
    });
  });
});

test('shows an error banner when the save fails', async () => {
  using extension = setUp();
  extension.shopify.applyMetafieldChange = vi
    .fn()
    .mockResolvedValue(
      createResult('applyMetafieldChange', {type: 'error', message: 'nope'}),
    );
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  await extension.render();

  const field = document.body.querySelector('s-text-area')!;
  field.value = 'Gate code 4411';
  fireEvent.change(field);

  await waitFor(() => {
    expect(document.body.querySelector('s-banner')?.textContent).toBe('saveFailed');
  });
});
