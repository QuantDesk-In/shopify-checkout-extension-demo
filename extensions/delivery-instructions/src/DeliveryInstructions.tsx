import '@shopify/ui-extensions/preact';
import {render} from 'preact';
import {useState} from 'preact/hooks';

import {
  GIFT_MESSAGE_MAX_LENGTH,
  METAFIELDS,
  type MetafieldChange,
  giftChange,
  isTooLong,
  normalizeText,
  parseSettings,
  textChange,
} from './logic';

// Component events are typed as plain DOM events.
const textValue = (event: Event) =>
  (event.currentTarget as HTMLElementTagNameMap['s-text-area']).value ?? '';
const isChecked = (event: Event) =>
  (event.currentTarget as HTMLElementTagNameMap['s-checkbox']).checked ?? false;

export default async () => {
  render(<Extension />, document.body);
};

function Extension() {
  const settings = parseSettings(shopify.settings.value);
  const [instructions, setInstructions] = useState('');
  const [isGift, setIsGift] = useState(false);
  const [giftMessage, setGiftMessage] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);

  // False for draft order invoices and some B2B checkouts, where the cart
  // can't take new metafields. Rendering a field that can't save would lose
  // the buyer's text.
  if (!shopify.instructions.value.metafields.canSetCartMetafields) {
    return null;
  }

  const {translate} = shopify.i18n;
  const canRemove = shopify.instructions.value.metafields.canDeleteCartMetafield;

  async function save(change: MetafieldChange) {
    if (change.type === 'removeCartMetafield' && !canRemove) return;
    const result = await shopify.applyMetafieldChange(change);
    if (result.type === 'error') {
      console.warn('applyMetafieldChange failed', result.message);
    }
    setSaveFailed(result.type === 'error');
  }

  function onInstructionsCommit(raw: string) {
    const value = normalizeText(raw);
    setInstructions(value);
    if (isTooLong(value, settings.maxLength)) return;
    save(textChange(METAFIELDS.instructions, value));
  }

  function onGiftToggle(checked: boolean) {
    setIsGift(checked);
    save(giftChange(checked));
    if (!checked && giftMessage !== '') {
      setGiftMessage('');
      save(textChange(METAFIELDS.giftMessage, ''));
    }
  }

  function onGiftMessageCommit(raw: string) {
    const value = normalizeText(raw);
    setGiftMessage(value);
    if (isTooLong(value, GIFT_MESSAGE_MAX_LENGTH)) return;
    save(textChange(METAFIELDS.giftMessage, value));
  }

  const tooLong = isTooLong(instructions, settings.maxLength);

  return (
    <s-stack gap="base">
      <s-text-area
        label={settings.label ?? translate('instructionsLabel')}
        value={instructions}
        maxLength={settings.maxLength}
        rows={3}
        error={tooLong ? translate('tooLong', {max: settings.maxLength}) : undefined}
        onInput={(event) => setInstructions(textValue(event))}
        onChange={(event) => onInstructionsCommit(textValue(event))}
      />
      <s-text color="subdued">
        {translate('characterCount', {
          count: [...instructions].length,
          max: settings.maxLength,
        })}
      </s-text>

      {settings.showGiftOption && (
        <s-checkbox
          label={translate('giftLabel')}
          checked={isGift}
          onChange={(event) => onGiftToggle(isChecked(event))}
        />
      )}

      {settings.showGiftOption && isGift && (
        <s-text-area
          label={translate('giftMessageLabel')}
          value={giftMessage}
          maxLength={GIFT_MESSAGE_MAX_LENGTH}
          rows={2}
          error={
            isTooLong(giftMessage, GIFT_MESSAGE_MAX_LENGTH)
              ? translate('tooLong', {max: GIFT_MESSAGE_MAX_LENGTH})
              : undefined
          }
          onChange={(event) => onGiftMessageCommit(textValue(event))}
        />
      )}

      {saveFailed && (
        <s-banner tone="critical">{translate('saveFailed')}</s-banner>
      )}
    </s-stack>
  );
}
