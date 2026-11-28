import type {
  CustomEvent,
  PixelEventsCheckoutCompleted,
  PixelEventsPageViewed,
} from '@shopify/web-pixels-extension';

// Published by the thank-you-survey extension. Keep both in sync.
export const SURVEY_EVENT = 'checkout_demo:survey_answered';

export interface Consent {
  analyticsProcessingAllowed: boolean;
  marketingAllowed: boolean;
  saleOfDataAllowed: boolean;
}

export interface PageViewPayload {
  event: 'page_view';
  event_id: string;
  occurred_at: string;
  url: string;
  referrer: string;
  title: string;
}

export interface PurchaseItem {
  variant_id: string | null;
  product_id: string | null;
  sku: string | null;
  title: string | null;
  quantity: number;
  price: number;
}

export interface PurchasePayload {
  event: 'purchase';
  event_id: string;
  occurred_at: string;
  order_id: string | null;
  checkout_token: string | null;
  value: number | null;
  subtotal: number | null;
  tax: number;
  shipping: number | null;
  currency: string | null;
  discount_codes: string[];
  items: PurchaseItem[];
}

export interface SurveyPayload {
  event: 'survey_answer';
  event_id: string;
  occurred_at: string;
  order_id: string;
  question: string;
  answer: string;
  answer_label: string;
}

export type Payload = PageViewPayload | PurchasePayload | SurveyPayload;

export function parseEndpoint(settings: Record<string, unknown>): string | undefined {
  const raw = settings.endpoint;
  if (typeof raw !== 'string') return undefined;
  try {
    const url = new URL(raw.trim());
    return url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

// Page views and survey answers are analytics. A purchase sent to an ad or
// affiliate endpoint is marketing and can count as a sale of data, so it
// needs all three.
export function canSend(event: Payload['event'], consent: Consent): boolean {
  if (!consent.analyticsProcessingAllowed) return false;
  if (event !== 'purchase') return true;
  return consent.marketingAllowed && consent.saleOfDataAllowed;
}

export function buildPageView(event: PixelEventsPageViewed): PageViewPayload {
  const {document} = event.context;
  return {
    event: 'page_view',
    event_id: event.id,
    occurred_at: event.timestamp,
    url: document.location.href,
    referrer: document.referrer,
    title: document.title,
  };
}

// No email, phone or address: the endpoint gets what a conversion needs and
// the order ID to join anything else on the server.
export function buildPurchase(event: PixelEventsCheckoutCompleted): PurchasePayload {
  const {checkout} = event.data;
  return {
    event: 'purchase',
    event_id: event.id,
    occurred_at: event.timestamp,
    order_id: checkout.order?.id ?? null,
    checkout_token: checkout.token,
    value: checkout.totalPrice?.amount ?? null,
    subtotal: checkout.subtotalPrice?.amount ?? null,
    tax: checkout.totalTax.amount,
    shipping: checkout.shippingLine?.price.amount ?? null,
    currency: checkout.currencyCode,
    discount_codes: checkout.discountApplications
      .filter((discount) => discount.type === 'DISCOUNT_CODE')
      .map((discount) => discount.title),
    items: checkout.lineItems.map((line) => ({
      variant_id: line.variant?.id ?? null,
      product_id: line.variant?.product.id ?? null,
      sku: line.variant?.sku ?? null,
      title: line.variant?.product.title ?? line.title,
      quantity: line.quantity,
      price: line.finalLinePrice.amount,
    })),
  };
}

const MAX_SURVEY_FIELD = 200;

// Anyone can publish a custom event from the browser console, so the data is
// checked before it is forwarded.
export function buildSurveyAnswer(event: CustomEvent): SurveyPayload | undefined {
  const data = event.customData ?? {};
  const fields = ['order_id', 'question', 'answer', 'answer_label'] as const;
  const values: Partial<Record<(typeof fields)[number], string>> = {};

  for (const field of fields) {
    const value = data[field];
    if (typeof value !== 'string' || value === '' || value.length > MAX_SURVEY_FIELD) {
      return undefined;
    }
    values[field] = value;
  }

  return {
    event: 'survey_answer',
    event_id: event.id,
    occurred_at: event.timestamp,
    order_id: values.order_id!,
    question: values.question!,
    answer: values.answer!,
    answer_label: values.answer_label!,
  };
}

// A JSON body sent as text/plain is a CORS "simple" request, so the browser
// skips the preflight. keepalive lets the request finish if the buyer leaves
// the page right after the event.
export function toRequest(payload: Payload): RequestInit {
  return {method: 'POST', body: JSON.stringify(payload), keepalive: true};
}
