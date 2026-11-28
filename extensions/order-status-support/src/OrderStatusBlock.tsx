import '@shopify/ui-extensions/preact';
import {render} from 'preact';

import {buildReorderUrl, buildSupportUrl} from './logic';

export default async () => {
  render(<Extension />, document.body);
};

function Extension() {
  const order = shopify.order.value;
  if (!order) return null;

  const {translate} = shopify.i18n;
  const settings = shopify.settings.value;
  const storefrontUrl = shopify.shop.storefrontUrl;

  const supportUrl = buildSupportUrl(settings.support_url, storefrontUrl, order.name);
  const reorderUrl =
    settings.show_reorder === false
      ? undefined
      : buildReorderUrl(storefrontUrl, shopify.lines.value);

  if (!supportUrl && !reorderUrl) return null;

  return (
    <s-section heading={translate('heading')}>
      <s-stack gap="base">
        <s-text>
          {translate('reference', {
            reference: order.confirmationNumber ?? order.name,
          })}
        </s-text>
        <s-stack direction="inline" gap="base">
          {reorderUrl && (
            <s-button variant="primary" href={reorderUrl}>
              {translate('reorder')}
            </s-button>
          )}
          {supportUrl && (
            <s-button variant="secondary" href={supportUrl}>
              {translate('contact')}
            </s-button>
          )}
        </s-stack>
      </s-stack>
    </s-section>
  );
}
