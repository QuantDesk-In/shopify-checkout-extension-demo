# Shopify checkout extension demo

A small extension-only Shopify app that shows the three pieces most checkout.liquid and "additional scripts" migrations need:

1. A field on the shipping step that saves to the order (delivery instructions and a gift message).
2. Content on the Thank you and Order status pages (a post-purchase survey, and a reorder and support block).
3. A web pixel that sends page views, purchases and survey answers to your own endpoint.

It uses checkout UI extensions API `2026-10`, Preact and Polaris web components (`s-*` elements), and `@shopify/web-pixels-extension` 2.x. There is no app server. Everything deploys with Shopify CLI.

## What changed

- **checkout.liquid** is no longer supported for the Information, Shipping and Payment steps. It was turned off for the Thank you and Order status pages on 28 August 2025.
- **Additional scripts** stopped on the Thank you and Order status pages on 28 August 2025 for Plus stores and on 26 August 2026 for all other stores.
- **Script tags** stopped running on the Order status page on 28 August 2025 for Plus stores and on 26 August 2026 for all other stores.

The usual casualties are conversion tags (Meta, Google Ads, TikTok, affiliate networks), GA snippets, post-purchase surveys and custom order status content. Nothing on the page tells the merchant they stopped; the numbers just drop.

The replacements:

| Old | New |
| --- | --- |
| checkout.liquid fields and content | Checkout UI extensions |
| Order status page content | Customer account UI extensions |
| Tracking code in additional scripts | Web pixels (app pixels or custom pixels) |

References:

- Apps in checkout: https://shopify.dev/docs/apps/build/checkout
- Thank you and Order status upgrade: https://help.shopify.com/en/manual/checkout-settings/customize-checkout-configurations/upgrade-thank-you-order-status
- Order status script tags: https://shopify.dev/docs/apps/build/online-store/blocking-script-tags

## What is in the repo

| Extension | Type | Target | Plans |
| --- | --- | --- | --- |
| `delivery-instructions` | Checkout UI extension | `purchase.checkout.shipping-option-list.render-after` | Shopify Plus only |
| `thank-you-survey` | Checkout UI extension | `purchase.thank-you.block.render` | Basic and up |
| `order-status-support` | Customer account UI extension | `customer-account.order-status.block.render` | Basic and up |
| `conversion-pixel` | Web pixel extension | `page_viewed`, `checkout_completed`, one custom event | All plans |

Extensions on the Information, Shipping and Payment steps only render on Shopify Plus. Extensions on the Thank you and Order status pages work on every plan except Shopify Starter. If a non-Plus merchant wants delivery instructions, the options are a cart page field in the theme (saved as a cart attribute or cart metafield through the Storefront API) or moving the field to a Plus store.

```
shopify.app.toml               app config, scopes, order metafield definitions
extensions/
  delivery-instructions/       shipping step field and gift message
  thank-you-survey/            "How did you hear about us?" on the Thank you page
  order-status-support/        reorder and support links on the Order status page
  conversion-pixel/            web pixel
```

Each extension keeps plain logic in `src/logic.ts` (or `src/payload.ts`) and the UI in one component file. Tests live in each extension's `tests/` folder.

### Delivery instructions

A text area under the shipping methods with a character counter and limit, plus a "This order is a gift" checkbox that opens a gift message field.

Values are saved with `shopify.applyMetafieldChange` as cart metafields in the app namespace:

| Cart metafield | Type |
| --- | --- |
| `$app.delivery_instructions` | `multi_line_text_field` |
| `$app.gift` | `boolean` |
| `$app.gift_message` | `multi_line_text_field` |

`shopify.app.toml` declares matching order metafield definitions with `capabilities.cart_to_order_copyable = true`, so Shopify copies each value to the order when the order is created. The definitions need the `write_orders` scope. The values don't appear on the order page in the admin by default; the app reads them through the Admin API with namespace `$app`, and reading orders needs approval for protected customer data.

This uses cart metafields rather than cart attributes because `applyAttributeChange` is deprecated in favour of cart metafields. Attributes are also shared, so any other app or theme can overwrite them.

Settings in the checkout editor:

| Key | Type | Default |
| --- | --- | --- |
| `instructions_label` | single line text | "Delivery instructions" |
| `max_length` | integer, 20 to 500 | 250 |
| `show_gift_option` | boolean | on |

Limits:

- When `instructions.metafields.canSetCartMetafields` is false (draft order invoices, some B2B checkouts) the extension renders nothing.
- Accelerated checkouts such as Apple Pay and Google Pay skip the shipping step and can't write cart metafields, so those orders have no instructions.
- The field keeps its text while the buyer stays on the step. If they go back to Information and return, the saved value is still on the cart but the field shows empty.

Reference: https://shopify.dev/docs/api/checkout-ui-extensions/latest/target-apis/platform-apis/metafields-api and https://shopify.dev/docs/apps/build/metafields/use-metafield-capabilities

### Thank you page survey

A single-choice "How did you hear about us?" question. The question and up to 8 answers (one per line) are extension settings. Each answer is stored as a slug, so editing a label's case or punctuation later doesn't split the results.

**Where answers go.** On submit the extension calls `shopify.analytics.publish('checkout_demo:survey_answered', {...})`. Shopify passes custom events to the web pixels on the page, and `conversion-pixel` forwards the answer to its endpoint:

```json
{
  "event": "survey_answer",
  "event_id": "sh-...",
  "occurred_at": "2026-11-20T15:05:00.000Z",
  "order_id": "gid://shopify/Order/1001",
  "question": "How did you hear about us?",
  "answer": "podcast",
  "answer_label": "Podcast"
}
```

This needs no app server and no network access approval. The trade-offs:

- The survey only shows when the buyer has allowed analytics. Without that consent the pixel doesn't load and the answer would be lost.
- Custom events can be published by anyone from the browser console. The pixel checks field types and lengths, but your endpoint should treat the data as untrusted and dedupe on `order_id`.
- The answer is not stored on the order. Thank you page extensions can't write cart or order metafields (`applyMetafieldChange` only runs during checkout) and can't call the Admin API.

**Storing answers on the order.** Add a small backend:

1. Set `network_access = true` under `[extensions.capabilities]` and enable network access for the app in the Dev Dashboard (Settings > Access requests).
2. `fetch` your endpoint with `Authorization: Bearer ${await shopify.sessionToken.get()}` and the order ID from `shopify.orderConfirmation.value.order.id`.
3. On the server, verify the session token with Shopify's library, then write an order metafield with `metafieldsSet` (needs the `write_orders` scope).
4. Return `Access-Control-Allow-Origin: *`. Extensions run in a web worker whose origin can change.

An app proxy also works as the endpoint. Requests from extensions don't include `logged_in_customer_id`, and password-protected stores aren't supported.

Reference: https://shopify.dev/docs/api/checkout-ui-extensions/latest/target-apis/platform-apis/analytics-api and https://shopify.dev/docs/apps/build/checkout/capabilities

### Order status help block

Shows the order's confirmation number, a "Buy these items again" button and a "Contact support" button.

- Reorder builds a cart permalink, `https://<store>/cart/<variant>:<qty>,...`, from the order's lines. Lines for the same variant are merged. It doesn't carry over selling plans (subscriptions) or line item properties, and it doesn't check stock.
- The support link uses the `support_url` setting (a full URL or a store path such as `/pages/contact`) and adds `?order=%231001`. It's hidden if the setting is empty.

Settings: `support_url` (single line text), `show_reorder` (boolean, default on).

The Order status page belongs to customer account UI extensions, so this extension uses `shopify.order`, `shopify.lines` and `shopify.shop` from that API.

Reference: https://shopify.dev/docs/api/customer-account-ui-extensions/latest/targets and https://shopify.dev/docs/apps/build/checkout/create-cart-permalinks

### Conversion pixel

An app pixel in the strict sandbox. It subscribes to `page_viewed`, `checkout_completed` and the survey's custom event, and POSTs one JSON body per event to the `endpoint` setting (HTTPS only).

A purchase looks like this:

```json
{
  "event": "purchase",
  "event_id": "sh-...",
  "occurred_at": "2026-11-20T15:04:05.000Z",
  "order_id": "5550001112",
  "checkout_token": "ct_abc",
  "value": 118.5,
  "subtotal": 100,
  "tax": 8.5,
  "shipping": 10,
  "currency": "USD",
  "discount_codes": ["WELCOME10"],
  "items": [
    {"variant_id": "4401", "product_id": "901", "sku": "TOTE-NAT", "title": "Canvas tote", "quantity": 2, "price": 60}
  ]
}
```

- `checkout_completed` fires once per checkout, usually on the Thank you page. If the store runs a post-purchase upsell, it fires on the first upsell page instead. Dedupe on `order_id`.
- The body is sent as `text/plain` with `keepalive: true`. That makes it a CORS simple request with no preflight, and the request can finish after the page unloads. Parse the body as JSON on the server. The pixel ignores the response.
- No email, phone or address is sent. Reading the buyer's email also needs the `read_customer_email` scope and protected customer data approval.

**Consent.** The `[customer_privacy]` block in `shopify.extension.toml` sets `analytics = true` and the other purposes to off, so Shopify loads the pixel once the visitor allows analytics. Page views and survey answers then go out. A purchase also needs marketing and sale-of-data consent, which the pixel checks at send time from `init.customerPrivacy` and the `visitorConsentCollected` event. If the endpoint feeds ad platforms only, set `marketing = true` and `sale_of_data = "enabled"` so Shopify doesn't load the pixel at all without that consent.

Reference: https://shopify.dev/docs/api/web-pixels-api/pixel-privacy and https://shopify.dev/docs/api/web-pixels-api/standard-events/checkout_completed

## Run it on a development store

You need Node 22.12 or later, a Shopify Partner or Dev Dashboard account, and a development store. Use a dev store with Shopify Plus enabled if you want to see the shipping step extension.

```sh
npm install
npm test            # unit and render tests, no network
npm run typecheck   # tsc for each extension
npm run dev         # shopify app dev
```

`shopify app dev` asks you to create or pick an app and fills in `client_id` in `shopify.app.toml`. It then installs the app on the dev store and serves the extensions. Press `p` to open the Dev Console with preview links.

To preview a block on a specific spot, add `?placement-reference=` to the checkout or order status URL. For example `ORDER_STATUS1` on the Thank you page.

### Admin setup

1. **Checkout editor.** Go to Settings > Checkout > Customize. On the Shipping step, add "Delivery instructions"; it renders below the shipping methods. On the Thank you page, add the "Post-purchase survey" block. On the Order status page, add "Order help and reorder". Each extension's settings are in the editor sidebar.
2. **Connect the pixel.** App pixels stay disconnected until the app calls `webPixelCreate`. With `shopify app dev` running, open GraphiQL from the CLI and run:

   ```graphql
   mutation {
     webPixelCreate(webPixel: {settings: "{\"endpoint\":\"https://collect.example.com/shopify\"}"}) {
       userErrors { code field message }
       webPixel { id settings }
     }
   }
   ```

   Use `webPixelUpdate` to change the endpoint later. Shopify validates the settings against `shopify.extension.toml`.
3. **Customer events.** Settings > Customer events > App pixels should list the app as Connected. If the store uses a cookie banner, accept analytics in it before testing.

### Deploy

```sh
npm run deploy   # shopify app deploy
```

This creates an app version with all four extensions and the order metafield definitions.

## Tests

`npm test` runs vitest across `extensions/*/tests`:

- Plain logic: settings parsing, text normalisation, character limits, metafield change objects, survey option parsing, reorder and support URLs, pixel payloads and consent rules.
- Rendering: the three UI extensions render in jsdom with `@shopify/ui-extensions-tester`, which provides a typed mock of the `shopify` global for each target.

`npm run build` runs `shopify app build`, which bundles every extension locally and doesn't need a Shopify login.

## Need your checkout scripts moved?

Quantdesk moves additional scripts and checkout.liquid customisations to extensions and pixels: https://quantdeskhq.com/shopify/agencies/

## License

MIT. See [LICENSE](LICENSE).
