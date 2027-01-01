import { router } from 'expo-router';
import { useState } from 'react';

import { Banner } from '@/components/banner';
import { ChipGroup } from '@/components/chip-group';
import { Heading } from '@/components/heading';
import { LinkRow } from '@/components/list-row';
import { QueryGate } from '@/components/query-gate';
import { StepProgress } from '@/components/step-progress';
import { TextField } from '@/components/text-field';
import type { ItemChoices } from '@/lib/backend';
import { changeDraft, useDraft } from '@/lib/draft-store';
import {
  confirmed,
  missingDetails,
  notSure,
  type AiField,
  type BrandAnswer,
  type ItemDraft,
} from '@/lib/item-draft';
import { sizeChips, sizeWords } from '@/lib/item-words';
import { useItemChoices } from '@/lib/queries';

import { FormScreen } from './form-screen';
import { PhotoRow } from './photo-row';

const other = 'Other';
const brandAnswers: BrandAnswer[] = ['I know the brand', 'No brand', 'Not sure'];

/** Figma 4.05 and 4.06 after AI, 4.11 by hand, and 14.28 for a published item. */
export function DetailsScreen() {
  return (
    <QueryGate query={useItemChoices()} title="New listing">
      {(choices) => <Details choices={choices} />}
    </QueryGate>
  );
}

function Details({ choices }: { choices: ItemChoices }) {
  const draft = useDraft();
  const changes = draft.itemId !== undefined;
  const missing = missingDetails(draft);
  /** An answer of the student also confirms what AI wrote there. */
  const set = (field: AiField, change: Partial<ItemDraft>) =>
    changeDraft({ ...change, toCheck: confirmed(draft, field) });
  const toCheck = (field: AiField) => draft.toCheck.includes(field);

  return (
    <FormScreen
      first
      title={changes ? 'Edit listing' : 'New listing'}
      missing={missing}
      next="Continue"
      onNext={() => router.push('/new-item/way')}
    >
      {!changes && <StepProgress step={2} of={4} />}
      {draft.usedAi ? (
        <Heading
          title="Please review the stitched fields"
          text="AI prepared these details. Select a field to confirm or change it. The line then becomes solid."
        />
      ) : (
        <Heading title={changes ? 'Edit the details' : 'Please describe your item'} />
      )}
      {!draft.usedAi && !changes && (
        <Banner
          tone="info"
          title="AI is not used for this listing"
          text="Your photos stay with BARTR. All features remain available."
        />
      )}
      <PhotoRow />
      <TextField
        label="Title"
        placeholder="For example: navy wool blazer"
        maxLength={60}
        value={draft.title}
        toCheck={toCheck('title')}
        onOpen={() => set('title', {})}
        onChangeText={(title) => set('title', { title })}
      />
      <ChipGroup
        single
        label="Type"
        options={choices.types}
        selected={[draft.type]}
        toCheck={toCheck('type')}
        onChange={([type = '']) => set('type', { type })}
      />
      <Size draft={draft} toCheck={toCheck('size')} set={(change) => set('size', change)} />
      <ChipGroup
        single
        label="Color"
        options={choices.colors}
        selected={[draft.color]}
        toCheck={toCheck('color')}
        onChange={([color = '']) => set('color', { color })}
      />
      <ChipGroup
        single
        label="Material, optional"
        options={[...choices.materials, notSure]}
        selected={[draft.material]}
        toCheck={toCheck('material')}
        onChange={([material = '']) => set('material', { material })}
      />
      <ChipGroup
        single
        label="Brand, optional"
        options={brandAnswers}
        selected={[draft.brandAnswer]}
        help={
          draft.usedAi && draft.brandAnswer === ''
            ? 'We could not read this. You may leave it empty.'
            : undefined
        }
        onChange={([answer]) => set('brand', { brandAnswer: answer as BrandAnswer })}
      />
      {draft.brandAnswer === 'I know the brand' && (
        <TextField
          label="Name of the brand"
          maxLength={40}
          value={draft.brand}
          toCheck={toCheck('brand')}
          onOpen={() => set('brand', {})}
          onChangeText={(brand) => set('brand', { brand })}
        />
      )}
      <ChipGroup
        single
        label="Condition"
        options={choices.conditions}
        selected={[draft.condition]}
        help="Please look at the item carefully and choose the condition that fits best."
        onChange={([condition = '']) => changeDraft({ condition })}
      />
      <TextField
        multiline
        label="Description, optional"
        help="For example: how often you wore it, and how it fits."
        maxLength={500}
        value={draft.description}
        toCheck={toCheck('description')}
        onOpen={() => set('description', {})}
        onChangeText={(description) => set('description', { description })}
      />
      {draft.usedAi && missing.length === 0 && (
        <Banner
          tone="success"
          title="Thank you. Everything is confirmed"
          text={
            draft.aiSize !== '' && draft.aiSize !== draft.size
              ? `You changed the size from ${draft.aiSize} to ${draft.size}. Your entry is always used.`
              : 'Your entries are always used.'
          }
        />
      )}
    </FormScreen>
  );
}

type SizeProps = {
  draft: ItemDraft;
  toCheck: boolean;
  set: (change: Partial<ItemDraft>) => void;
};

function Size({ draft, toCheck, set }: SizeProps) {
  const { size, sizeIsEstimate } = draft;
  const isLetter = sizeChips.some((letter) => letter === size);
  const [writes, setWrites] = useState(false);
  const isOther = writes || (size !== '' && !isLetter);
  const help = toCheck
    ? 'AI read this from the label. Please check it on the item.'
    : sizeIsEstimate
      ? `Students will see “${sizeWords({ size, size_is_estimate: true })}”, because the size is your estimate.`
      : undefined;
  return (
    <>
      <ChipGroup
        single
        label="Size"
        options={[...sizeChips, other]}
        selected={[isOther ? other : size]}
        toCheck={toCheck}
        help={isOther ? undefined : help}
        onChange={([answer = '']) => {
          setWrites(answer === other);
          // A second press on the answer of AI confirms it.
          if (answer === (isOther ? other : size)) set({});
          else set({ size: answer === other ? '' : answer, sizeIsEstimate: false });
        }}
      />
      {isOther && (
        <TextField
          label="Size on the label"
          placeholder="For example: 32 or US 9"
          help={help}
          maxLength={12}
          autoCapitalize="characters"
          value={size}
          toCheck={toCheck}
          onOpen={() => set({})}
          onChangeText={(text) =>
            set({ size: text.replace(/[^A-Za-z0-9 ./-]/g, '').trimStart(), sizeIsEstimate: false })
          }
        />
      )}
      <LinkRow
        icon="tag"
        title="The label is missing or not clear"
        onPress={() => router.push('/new-item/label')}
      />
    </>
  );
}
