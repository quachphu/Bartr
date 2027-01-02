import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipGroup } from '@/components/chip-group';
import { EmptyState } from '@/components/empty-state';
import { ExchangeGate } from '@/components/exchange-gate';
import { Heading } from '@/components/heading';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { StarChoice } from '@/components/stars';
import { TextField } from '@/components/text-field';
import { reviewTags, sendReview, type Exchange } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { useExchangeStep } from '@/lib/queries';

/** Figma 8.10 and 8.11. */
export function ReviewScreen({ id }: { id: string }) {
  return (
    <ExchangeGate id={id}>
      {(exchange) =>
        exchange.review.can_write ? (
          <WriteReview exchange={exchange} />
        ) : (
          <Screen onClose={() => router.dismissTo(`/exchanges/${id}`)}>
            <EmptyState
              icon="star"
              title={exchange.review.mine ? 'Thank you' : 'The time for a review is over'}
              text={
                exchange.review.mine
                  ? 'Both reviews become visible when both of you have written one, or 7 days after the exchange.'
                  : 'A review is possible for 7 days after an exchange.'
              }
              action="Go to my exchanges"
              onAction={() => enter('/exchanges')}
            />
          </Screen>
        )
      }
    </ExchangeGate>
  );
}

function WriteReview({ exchange }: { exchange: Exchange }) {
  const { id, other } = exchange;
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<readonly string[]>([]);
  const [comment, setComment] = useState('');
  const send = useExchangeStep(() => sendReview(id, { stars, tags, comment: comment.trim() }));
  return (
    <Screen
      onClose={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button
            label="Send my review"
            disabled={stars === 0}
            loading={send.isPending}
            onPress={() => send.mutate()}
          />
          <Button look="quiet" label="Not now" onPress={goBack} />
        </>
      }
    >
      <Heading
        title="How was your exchange?"
        text={`Your review is about the exchange with ${other.preferred_name}.`}
      />
      <StarChoice count={stars} onChange={setStars} />
      <ChipGroup
        label="What went well? (optional)"
        options={reviewTags}
        selected={tags}
        onChange={setTags}
      />
      <TextField
        multiline
        label="Add a comment (optional)"
        help="Other students on your campus will see this."
        maxLength={300}
        value={comment}
        onChangeText={setComment}
      />
      <AppText kind="bodySm" color="textSecondary">
        Your review becomes visible after both of you have written one, or 7 days after the
        exchange. It cannot be changed afterwards.
      </AppText>
    </Screen>
  );
}
