export interface ReorderLine {
  quantity: number;
  merchandise: {id: string};
}

// "gid://shopify/ProductVariant/123" -> "123". Cart permalinks only take
// numeric variant IDs.
export function numericId(gid: string): string | undefined {
  const match = /^gid:\/\/shopify\/ProductVariant\/(\d+)$/.exec(gid);
  return match?.[1];
}

// Builds a cart permalink (/cart/<variant>:<qty>,...) that opens a new
// checkout with the same items. See https://shopify.dev/docs/apps/build/checkout/create-cart-permalinks
export function buildReorderUrl(
  storefrontUrl: string | undefined,
  lines: ReorderLine[],
): string | undefined {
  if (!storefrontUrl) return undefined;

  const quantities = new Map<string, number>();
  for (const line of lines) {
    const id = numericId(line.merchandise.id);
    if (!id || !Number.isInteger(line.quantity) || line.quantity < 1) continue;
    quantities.set(id, (quantities.get(id) ?? 0) + line.quantity);
  }
  if (quantities.size === 0) return undefined;

  const items = [...quantities].map(([id, qty]) => `${id}:${qty}`).join(',');
  return `${storefrontUrl.replace(/\/+$/, '')}/cart/${items}`;
}

// Accepts a full http(s) URL or a path on the storefront, and adds the order
// name so the support team sees which order the buyer means. A path needs
// the storefront URL to resolve against.
export function buildSupportUrl(
  setting: unknown,
  storefrontUrl: string | undefined,
  orderName: string | undefined,
): string | undefined {
  if (typeof setting !== 'string' || setting.trim() === '') return undefined;

  let url: URL;
  try {
    url = new URL(setting.trim(), storefrontUrl);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;

  if (orderName) url.searchParams.set('order', orderName);
  return url.toString();
}
