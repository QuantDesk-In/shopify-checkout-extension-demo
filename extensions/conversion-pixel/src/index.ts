import {register} from '@shopify/web-pixels-extension';

import {
  SURVEY_EVENT,
  type Consent,
  type Payload,
  buildPageView,
  buildPurchase,
  buildSurveyAnswer,
  canSend,
  parseEndpoint,
  toRequest,
} from './payload';

register(({analytics, init, settings, customerPrivacy}) => {
  const endpoint = parseEndpoint(settings);
  if (!endpoint) return;

  // Consent can change after load, for example when the buyer answers the
  // cookie banner, so read it at send time rather than once.
  let consent: Consent = init.customerPrivacy;
  customerPrivacy.subscribe('visitorConsentCollected', (event) => {
    consent = event.customerPrivacy;
  });

  const send = (payload: Payload) => {
    if (!canSend(payload.event, consent)) return;
    fetch(endpoint, toRequest(payload)).catch(() => {});
  };

  analytics.subscribe('page_viewed', (event) => {
    send(buildPageView(event));
  });

  analytics.subscribe('checkout_completed', (event) => {
    send(buildPurchase(event));
  });

  analytics.subscribe(SURVEY_EVENT, (event) => {
    const payload = buildSurveyAnswer(event);
    if (payload) send(payload);
  });
});
