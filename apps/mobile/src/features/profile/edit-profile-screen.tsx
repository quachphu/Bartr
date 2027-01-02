import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { LinkRow } from '@/components/list-row';
import { MemberGate } from '@/components/member-gate';
import { Screen } from '@/components/screen';
import { useAccount } from '@/lib/queries';
import { goBack } from '@/lib/go-back';

import { SavedAnswers, type Answers } from './saved-answers';

/** Figma 14.03. Photos, prompts and collections are not a part of the first version. */
export function EditProfileScreen({ answers }: { answers: Answers }) {
  const title = 'Edit profile';
  const about = useAccount().data?.about;
  return (
    <MemberGate title={title}>
      {(me) => (
        <Screen
          title={title}
          onBack={goBack}
          footer={
            <Button
              look="secondary"
              label="View my profile"
              onPress={() => router.push(`/students/${me.username}`)}
            />
          }
        >
          <View>
            <AppText kind="label">Shown on your profile</AppText>
            <LinkRow
              icon="user"
              title="Name and username"
              detail={me.preferred_name}
              onPress={() => router.push('/settings/shown-name')}
            />
            <LinkRow
              icon="edit"
              title="About you"
              detail={about === '' ? 'Not added' : about}
              onPress={() => router.push('/settings/about-me')}
            />
          </View>
          <View>
            <AppText kind="label">Your answers. You decide what others see</AppText>
            <SavedAnswers answers={answers} />
          </View>
        </Screen>
      )}
    </MemberGate>
  );
}
