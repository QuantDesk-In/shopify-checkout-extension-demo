// The web pixel subscribes to this exact name. Keep both in sync.
export const SURVEY_EVENT = 'checkout_demo:survey_answered';

export const MAX_OPTIONS = 8;

export const DEFAULT_OPTIONS = [
  'Search engine',
  'Instagram or Facebook',
  'TikTok',
  'Friend or family',
  'Podcast or YouTube',
  'Other',
];

export interface SurveyOption {
  value: string;
  label: string;
}

export function slugify(label: string): string {
  return label
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

// Merchants type the answers one per line in the checkout editor. Blank lines
// and duplicates are dropped. The stored value is a slug, so editing a label's
// case or punctuation later doesn't split the answers in reports.
export function parseOptions(raw: unknown): SurveyOption[] {
  const lines =
    typeof raw === 'string' && raw.trim() !== ''
      ? raw.split(/\r?\n/)
      : DEFAULT_OPTIONS;

  const seen = new Set<string>();
  const options: SurveyOption[] = [];

  for (const line of lines) {
    const label = line.trim();
    const value = slugify(label) || label.toLowerCase();
    if (!label || seen.has(value)) continue;
    seen.add(value);
    options.push({value, label});
    if (options.length === MAX_OPTIONS) break;
  }

  return options;
}

export function parseQuestion(raw: unknown): string | undefined {
  return typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : undefined;
}

export interface SurveyAnswer {
  order_id: string;
  question: string;
  answer: string;
  answer_label: string;
}

export function buildSurveyAnswer(input: {
  orderId: string;
  question: string;
  option: SurveyOption;
}): SurveyAnswer {
  return {
    order_id: input.orderId,
    question: input.question,
    answer: input.option.value,
    answer_label: input.option.label,
  };
}
