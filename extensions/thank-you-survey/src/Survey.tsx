import '@shopify/ui-extensions/preact';
import {render} from 'preact';
import {useState} from 'preact/hooks';

import {
  SURVEY_EVENT,
  buildSurveyAnswer,
  parseOptions,
  parseQuestion,
} from './logic';

export default async () => {
  render(<Extension />, document.body);
};

type Status = 'idle' | 'sending' | 'sent' | 'failed';

function Extension() {
  const [selected, setSelected] = useState<string | undefined>();
  const [status, setStatus] = useState<Status>('idle');

  // Answers reach your endpoint through the web pixel, which only loads with
  // analytics consent. Without it the answer would go nowhere, so don't ask.
  if (!shopify.customerPrivacy.value.allowedProcessing.analytics) {
    return null;
  }

  const order = shopify.orderConfirmation.value?.order;
  if (!order) return null;

  const {translate} = shopify.i18n;
  const question =
    parseQuestion(shopify.settings.value.question) ?? translate('defaultQuestion');
  const options = parseOptions(shopify.settings.value.options);

  if (status === 'sent') {
    return <s-banner tone="success">{translate('thanks')}</s-banner>;
  }

  async function submit() {
    const option = options.find((item) => item.value === selected);
    if (!option || !order) return;

    setStatus('sending');
    const answer = buildSurveyAnswer({orderId: order.id, question, option});
    try {
      const published = await shopify.analytics.publish(SURVEY_EVENT, {...answer});
      setStatus(published ? 'sent' : 'failed');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <s-section heading={question}>
      <s-stack gap="base">
        <s-choice-list
          label={question}
          labelAccessibilityVisibility="exclusive"
          name="survey"
          onChange={(event) => {
            const list = event.currentTarget as HTMLElementTagNameMap['s-choice-list'];
            setSelected(list.values?.[0]);
          }}
        >
          {options.map((option) => (
            <s-choice key={option.value} value={option.value}>
              {option.label}
            </s-choice>
          ))}
        </s-choice-list>
        <s-button
          variant="primary"
          disabled={!selected}
          loading={status === 'sending'}
          onClick={submit}
        >
          {translate('submit')}
        </s-button>
        {status === 'failed' && (
          <s-text color="subdued">{translate('failed')}</s-text>
        )}
      </s-stack>
    </s-section>
  );
}
