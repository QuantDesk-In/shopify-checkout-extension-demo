import type {
  CustomEvent,
  PixelEventsCheckoutCompleted,
  PixelEventsPageViewed,
} from '@shopify/web-pixels-extension';
import {describe, expect, it} from 'vitest';

import {SURVEY_EVENT as PUBLISHED_SURVEY_EVENT} from '../../thank-you-survey/src/logic';
import {
  SURVEY_EVENT,
  buildPageView,
  buildPurchase,
  buildSurveyAnswer,
  canSend,
  parseEndpoint,
  toRequest,
} from '../src/payload';

const money = (amount: number) => ({amount, currencyCode: 'USD'});

const checkoutCompleted = {
  id: 'sh-evt-1',
  name: 'checkout_completed',
  timestamp: '2026-11-20T15:04:05.000Z',
  data: {
    checkout: {
      token: 'ct_abc',
      order: {id: '5550001112', customer: null},
      currencyCode: 'USD',
      totalPrice: money(118.5),
      subtotalPrice: money(100),
      totalTax: money(8.5),
      shippingLine: {price: money(10)},
      email: 'buyer@example.com',
      phone: '+15555550100',
      discountApplications: [
        {type: 'DISCOUNT_CODE', title: 'WELCOME10'},
        {type: 'AUTOMATIC', title: 'Free shipping over $100'},
      ],
      lineItems: [
        {
          title: 'Canvas tote',
          quantity: 2,
          finalLinePrice: money(60),
          variant: {
            id: '4401',
            sku: 'TOTE-NAT',
            product: {id: '901', title: 'Canvas tote'},
          },
        },
        {
          title: 'Removed product',
          quantity: 1,
          finalLinePrice: money(40),
          variant: null,
        },
      ],
    },
  },
} as unknown as PixelEventsCheckoutCompleted;

const surveyEvent = (customData: Record<string, unknown> | null) =>
  ({
    id: 'sh-evt-9',
    name: SURVEY_EVENT,
    timestamp: '2026-11-20T15:05:00.000Z',
    customData,
  }) as unknown as CustomEvent;

const consent = (analytics: boolean, marketing: boolean, saleOfData: boolean) => ({
  analyticsProcessingAllowed: analytics,
  marketingAllowed: marketing,
  saleOfDataAllowed: saleOfData,
});

describe('parseEndpoint', () => {
  it('accepts an https URL', () => {
    expect(parseEndpoint({endpoint: ' https://collect.example.com/shopify '})).toBe(
      'https://collect.example.com/shopify',
    );
  });

  it('rejects missing, malformed and plain http endpoints', () => {
    expect(parseEndpoint({})).toBeUndefined();
    expect(parseEndpoint({endpoint: 'collect.example.com'})).toBeUndefined();
    expect(parseEndpoint({endpoint: 'http://collect.example.com'})).toBeUndefined();
  });
});

describe('canSend', () => {
  it('sends nothing without analytics consent', () => {
    expect(canSend('page_view', consent(false, true, true))).toBe(false);
    expect(canSend('purchase', consent(false, true, true))).toBe(false);
  });

  it('sends page views and survey answers with analytics consent alone', () => {
    expect(canSend('page_view', consent(true, false, false))).toBe(true);
    expect(canSend('survey_answer', consent(true, false, false))).toBe(true);
  });

  it('needs marketing and sale of data consent for a purchase', () => {
    expect(canSend('purchase', consent(true, false, true))).toBe(false);
    expect(canSend('purchase', consent(true, true, false))).toBe(false);
    expect(canSend('purchase', consent(true, true, true))).toBe(true);
  });
});

describe('buildPurchase', () => {
  it('maps checkout_completed to a conversion payload', () => {
    expect(buildPurchase(checkoutCompleted)).toEqual({
      event: 'purchase',
      event_id: 'sh-evt-1',
      occurred_at: '2026-11-20T15:04:05.000Z',
      order_id: '5550001112',
      checkout_token: 'ct_abc',
      value: 118.5,
      subtotal: 100,
      tax: 8.5,
      shipping: 10,
      currency: 'USD',
      discount_codes: ['WELCOME10'],
      items: [
        {
          variant_id: '4401',
          product_id: '901',
          sku: 'TOTE-NAT',
          title: 'Canvas tote',
          quantity: 2,
          price: 60,
        },
        {
          variant_id: null,
          product_id: null,
          sku: null,
          title: 'Removed product',
          quantity: 1,
          price: 40,
        },
      ],
    });
  });

  it('leaves out contact details', () => {
    const body = JSON.stringify(buildPurchase(checkoutCompleted));
    expect(body).not.toContain('buyer@example.com');
    expect(body).not.toContain('+15555550100');
  });

  it('handles a checkout without shipping or totals', () => {
    const event = structuredClone(checkoutCompleted);
    event.data.checkout.shippingLine = null;
    event.data.checkout.totalPrice = null;
    event.data.checkout.order = null;

    expect(buildPurchase(event)).toMatchObject({
      order_id: null,
      value: null,
      shipping: null,
    });
  });
});

describe('buildPageView', () => {
  it('takes the page details from the event context', () => {
    const event = {
      id: 'sh-evt-2',
      timestamp: '2026-11-20T15:00:00.000Z',
      context: {
        document: {
          location: {href: 'https://example.com/products/tote'},
          referrer: 'https://www.google.com/',
          title: 'Canvas tote',
        },
      },
    } as unknown as PixelEventsPageViewed;

    expect(buildPageView(event)).toEqual({
      event: 'page_view',
      event_id: 'sh-evt-2',
      occurred_at: '2026-11-20T15:00:00.000Z',
      url: 'https://example.com/products/tote',
      referrer: 'https://www.google.com/',
      title: 'Canvas tote',
    });
  });
});

describe('buildSurveyAnswer', () => {
  const valid = {
    order_id: 'gid://shopify/Order/1001',
    question: 'How did you hear about us?',
    answer: 'podcast',
    answer_label: 'Podcast',
  };

  it('listens for the event name the survey publishes', () => {
    expect(SURVEY_EVENT).toBe(PUBLISHED_SURVEY_EVENT);
  });

  it('forwards a well-formed answer', () => {
    expect(buildSurveyAnswer(surveyEvent(valid))).toEqual({
      event: 'survey_answer',
      event_id: 'sh-evt-9',
      occurred_at: '2026-11-20T15:05:00.000Z',
      ...valid,
    });
  });

  it('drops events with missing, wrong-typed or oversized fields', () => {
    expect(buildSurveyAnswer(surveyEvent(null))).toBeUndefined();
    expect(buildSurveyAnswer(surveyEvent({...valid, answer: 42}))).toBeUndefined();
    expect(buildSurveyAnswer(surveyEvent({...valid, answer: ''}))).toBeUndefined();
    expect(
      buildSurveyAnswer(surveyEvent({...valid, answer_label: 'x'.repeat(201)})),
    ).toBeUndefined();
  });
});

describe('toRequest', () => {
  it('posts JSON without a content type header and with keepalive', () => {
    const request = toRequest(buildPurchase(checkoutCompleted));
    expect(request.method).toBe('POST');
    expect(request.keepalive).toBe(true);
    expect(request.headers).toBeUndefined();
    expect(JSON.parse(request.body as string).event).toBe('purchase');
  });
});
