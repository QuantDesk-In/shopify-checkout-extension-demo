// @vitest-environment jsdom
/// <reference types="@shopify/ui-extensions/purchase.thank-you.block.render" />
import {setUpExtension} from '@shopify/ui-extensions-tester';
import {fireEvent, waitFor} from '@testing-library/preact';
import {expect, test, vi} from 'vitest';

import {SURVEY_EVENT} from '../src/logic';

function setUp({analytics = true} = {}) {
  const extension = setUpExtension('purchase.thank-you.block.render');
  extension.shopify.settings.value = {
    question: undefined,
    options: 'Google\nPodcast\nFriend',
  };
  extension.shopify.orderConfirmation.value = {
    order: {id: 'gid://shopify/Order/1001'},
    number: 'KJ5WQ2XLM',
    isFirstOrder: true,
  };
  extension.shopify.customerPrivacy.value.allowedProcessing.analytics = analytics;
  return extension;
}

test('lists the configured answers under the default question', async () => {
  using extension = setUp();
  await extension.render();

  const section = document.body.querySelector('s-section')!;
  expect(section.getAttribute('heading')).toBe('defaultQuestion');
  const choices = [...document.body.querySelectorAll('s-choice')];
  expect(choices.map((choice) => choice.textContent)).toEqual([
    'Google',
    'Podcast',
    'Friend',
  ]);
});

test('stays hidden without analytics consent', async () => {
  using extension = setUp({analytics: false});
  await extension.render();

  expect(document.body.querySelector('s-choice-list')).toBeNull();
});

test('publishes the answer for the web pixel and thanks the buyer', async () => {
  using extension = setUp();
  const publish = vi.fn().mockResolvedValue(true);
  extension.shopify.analytics.publish = publish;
  await extension.render();

  const list = document.body.querySelector('s-choice-list')!;
  list.values = ['podcast'];
  fireEvent.change(list);
  fireEvent.click(document.body.querySelector('s-button')!);

  await waitFor(() => {
    expect(document.body.querySelector('s-banner')?.textContent).toBe('thanks');
  });
  expect(publish).toHaveBeenCalledWith(SURVEY_EVENT, {
    order_id: 'gid://shopify/Order/1001',
    question: 'defaultQuestion',
    answer: 'podcast',
    answer_label: 'Podcast',
  });
});
