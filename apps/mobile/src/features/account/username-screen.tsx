import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipGroup } from '@/components/chip-group';
import { Heading } from '@/components/heading';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { getUsernameIdeas, getUsernameState } from '@/lib/backend';
import { goBack } from '@/lib/go-back';
import { useSettled } from '@/lib/use-clock';

import { useAccountDraft } from './account-draft';

const problems = {
  taken: 'This username is not available. Please choose another one.',
  invalid: 'Please use 3 to 20 small letters, numbers, points or underscores.',
};

/** Figma 1.05. */
export function UsernameScreen() {
  const [draft, change] = useAccountDraft();
  const { username } = draft;
  const settled = useSettled(username);
  const name = draft.preferredName.trim() || draft.firstName;
  const ideas = useQuery({
    queryKey: ['username-ideas', name],
    queryFn: () => getUsernameIdeas(name),
  });
  const live = useQuery({
    queryKey: ['username-state', settled],
    queryFn: () => getUsernameState(settled),
    enabled: settled !== '',
    staleTime: 0,
  });
  // The button asks again, because another student can be faster.
  const check = useMutation({
    mutationFn: (name: string) => getUsernameState(name),
    networkMode: 'always',
  });
  const state = check.data ?? (settled === username ? live.data : undefined);
  const problem = state === 'taken' || state === 'invalid' ? problems[state] : undefined;

  const write = (text: string) => {
    check.reset();
    change({ username: text.replace(/^@/, '').trim().toLowerCase() });
  };
  const next = async () => {
    try {
      if ((await check.mutateAsync(username)) === 'available') router.push('/join/agree');
    } catch {
      // The banner explains it.
    }
  };

  return (
    <Screen
      title="Create your account"
      onBack={goBack}
      footer={<Button label="Continue" loading={check.isPending} onPress={() => void next()} />}
    >
      <Heading
        title="Choose a username"
        text="Your username is the address of your profile. You may change it once every 30 days."
      />
      <TextField
        label="Username"
        before="@"
        value={username}
        onChangeText={write}
        problem={problem}
        help={
          state === 'available'
            ? 'This username is available.'
            : 'Small letters, numbers, points and underscores.'
        }
        maxLength={21}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
      />
      {ideas.data && ideas.data.length > 0 && (
        <ChipGroup
          single
          label="Suggestions"
          options={ideas.data.map((idea) => `@${idea}`)}
          selected={[`@${username}`]}
          onChange={([idea = '']) => write(idea)}
        />
      )}
      <AppText kind="bodySm" color="textSecondary">
        Please do not include your last name, student number or phone number.
      </AppText>
      <ProblemBanner problem={check.error} />
    </Screen>
  );
}
