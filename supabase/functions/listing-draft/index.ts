import Anthropic from '@anthropic-ai/sdk';

import { ask, required, studentOf } from '../_shared/connect.ts';
import { askClaude } from './ask-claude.ts';
import { handleListingDraft, type Choices } from './handler.ts';

// The app offers the normal form long before this time is over.
const client = new Anthropic({
  apiKey: required('ANTHROPIC_API_KEY'),
  timeout: 25_000,
  maxRetries: 1,
});

Deno.serve((request) =>
  handleListingDraft(request, {
    studentOf,
    start: (student, key) =>
      ask<{ draft: unknown; choices: Choices }>('start_ai_draft_v1', {
        p_student: student,
        p_key: key,
      }),
    askAi: (question) => askClaude(client, question),
    finish: (student, key, outcome, draft, { inputTokens, outputTokens }) =>
      ask('finish_ai_draft_v1', {
        p_student: student,
        p_key: key,
        p_outcome: outcome,
        p_draft: draft,
        p_input_tokens: inputTokens,
        p_output_tokens: outputTokens,
      }),
  }),
);
