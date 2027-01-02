import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { LinkRow } from '@/components/list-row';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { useSavedDrafts } from '@/lib/draft-store';
import { enter } from '@/lib/enter';
import { forgetPhone } from '@/lib/forget-phone';
import { goBack } from '@/lib/go-back';
import { useMe, useStart } from '@/lib/queries';

/** Figma 16.01. A guest sees only the parts that work without an account. */
export function SettingsScreen() {
  const me = useMe().data;
  const canUseAi = useStart().data?.switches.ai_drafts === true;
  const isMember = me?.state === 'active';
  return (
    <Screen title="Settings" onBack={goBack}>
      {isMember && (
        <>
          <View>
            <AppText kind="label">Account</AppText>
            <LinkRow
              icon="user"
              title="Personal information"
              detail="Full name, school email and student status"
              onPress={() => router.push('/settings/personal')}
            />
            <LinkRow
              icon="ruler"
              title="Sizes and style"
              onPress={() => router.push('/settings/edit-profile')}
            />
          </View>
          <View>
            <AppText kind="label">Privacy and safety</AppText>
            <LinkRow
              icon="shield"
              title="Privacy and safety"
              onPress={() => router.push('/settings/privacy')}
            />
            <LinkRow
              icon="lock"
              title="Your data and your rights"
              onPress={() => router.push('/settings/data')}
            />
            {canUseAi && (
              <LinkRow
                icon="needle"
                title="AI for new listings"
                detail={me.ai_allowed ? 'On' : 'Off'}
                onPress={() => router.push('/settings/ai')}
              />
            )}
            <LinkRow
              icon="block"
              title="Blocked students"
              onPress={() => router.push('/settings/blocked')}
            />
          </View>
        </>
      )}
      <View>
        <AppText kind="label">Help and information</AppText>
        <LinkRow icon="help" title="Help" onPress={() => router.push('/help')} />
        <LinkRow icon="refresh" title="Guide to BARTR" onPress={() => router.push('/tour/ways')} />
        <LinkRow
          icon="info"
          title="Terms and policies"
          onPress={() => router.push('/settings/policies')}
        />
        <LinkRow
          icon="phone"
          title="Appearance and text size"
          onPress={() => router.push('/settings/look')}
        />
        <LinkRow
          icon="camera"
          title="Permissions on my phone"
          onPress={() => router.push('/settings/permissions')}
        />
        <LinkRow icon="hanger" title="About BARTR" onPress={() => router.push('/settings/about')} />
      </View>
      {me && (
        <View>
          <LogOut />
          {isMember && (
            <LinkRow
              danger
              icon="trash"
              title="Delete Account"
              onPress={() => router.push('/settings/delete')}
            />
          )}
        </View>
      )}
    </Screen>
  );
}

/** Figma 16.09. */
function LogOut() {
  const client = useQueryClient();
  const hasDrafts = useSavedDrafts().length > 0;
  const [asks, setAsks] = useState(false);
  const leave = useMutation({
    networkMode: 'always',
    mutationFn: () => forgetPhone(client),
    onSuccess: () => enter('/welcome'),
    onError: () => setAsks(false),
  });
  return (
    <>
      <LinkRow icon="logout" title="Log out" onPress={() => setAsks(true)} />
      <ProblemBanner problem={leave.error} />
      <ConfirmDialog
        visible={asks}
        title="Would you like to log out?"
        text={
          hasDrafts
            ? 'Your account stays as it is. Your drafts on this phone will be deleted. You need a new code to come back.'
            : 'Your account stays as it is. You need a new code to come back.'
        }
        confirm="Log out"
        cancel="Stay logged in"
        loading={leave.isPending}
        onConfirm={() => leave.mutate()}
        onCancel={() => setAsks(false)}
      />
    </>
  );
}
