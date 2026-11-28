export const METAFIELD_NAMESPACE = '$app';

export const METAFIELDS = {
  instructions: {key: 'delivery_instructions', type: 'multi_line_text_field'},
  gift: {key: 'gift', type: 'boolean'},
  giftMessage: {key: 'gift_message', type: 'multi_line_text_field'},
} as const;

export const DEFAULT_MAX_LENGTH = 250;
export const MIN_MAX_LENGTH = 20;
export const MAX_MAX_LENGTH = 500;
export const GIFT_MESSAGE_MAX_LENGTH = 200;

export interface DeliverySettings {
  label: string | undefined;
  maxLength: number;
  showGiftOption: boolean;
}

type RawSettings = Record<string, string | number | boolean | undefined>;

// Settings are empty until the merchant saves them in the checkout editor,
// so every field needs a fallback.
export function parseSettings(raw: RawSettings): DeliverySettings {
  const label =
    typeof raw.instructions_label === 'string'
      ? raw.instructions_label.trim()
      : '';

  return {
    label: label || undefined,
    maxLength: parseMaxLength(raw.max_length),
    showGiftOption: raw.show_gift_option !== false,
  };
}

function parseMaxLength(value: unknown): number {
  const number =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : NaN;

  if (!Number.isFinite(number)) return DEFAULT_MAX_LENGTH;
  return Math.min(MAX_MAX_LENGTH, Math.max(MIN_MAX_LENGTH, Math.round(number)));
}

// Trims the text, normalises line endings and drops runs of blank lines so
// the value reads cleanly on packing slips.
export function normalizeText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function isTooLong(text: string, maxLength: number): boolean {
  return [...text].length > maxLength;
}

export type MetafieldChange =
  | {
      type: 'updateCartMetafield';
      metafield: {namespace: string; key: string; type: string; value: string};
    }
  | {type: 'removeCartMetafield'; namespace: string; key: string};

type Field = (typeof METAFIELDS)[keyof typeof METAFIELDS];

// An empty value removes the metafield instead of storing an empty string,
// which metafield text types reject.
export function textChange(field: Field, value: string): MetafieldChange {
  if (value === '') {
    return {
      type: 'removeCartMetafield',
      namespace: METAFIELD_NAMESPACE,
      key: field.key,
    };
  }
  return {
    type: 'updateCartMetafield',
    metafield: {
      namespace: METAFIELD_NAMESPACE,
      key: field.key,
      type: field.type,
      value,
    },
  };
}

export function giftChange(isGift: boolean): MetafieldChange {
  return {
    type: 'updateCartMetafield',
    metafield: {
      namespace: METAFIELD_NAMESPACE,
      key: METAFIELDS.gift.key,
      type: METAFIELDS.gift.type,
      value: String(isGift),
    },
  };
}
