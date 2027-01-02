import { radius, space, type IconName } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { InfoRow } from '@/components/info-row';
import { ItemGrid } from '@/components/item-grid';
import { LinkRow } from '@/components/list-row';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Stars } from '@/components/stars';
import { blockStudent, codeOf, type Student } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { dayWords } from '@/lib/item-words';
import { useBlockedStudents, useChangeItems, useStudent } from '@/lib/queries';
import { useTheme } from '@/theme/use-theme';

/** Figma 3.08 and the same page of every other student. */
export function StudentScreen({ username }: { username: string }) {
  const student = useStudent(username);
  if (student.error && codeOf(student.error) === 'not_found') {
    return (
      <Screen onBack={goBack}>
        <EmptyState
          icon="user"
          title="This profile is not available"
          text="The student may have closed the account."
          action="Browse items"
          onAction={() => enter('/home')}
        />
      </Screen>
    );
  }
  return <QueryGate query={student}>{(data) => <Profile student={data} />}</QueryGate>;
}

/** "9 exchanges, 4.8 stars from 8 reviews" */
function numberWords({ exchanges, rating, review_count: reviews }: Student): string {
  if (exchanges === 0) return 'New on BARTR';
  const count = `${String(exchanges)} ${exchanges === 1 ? 'exchange' : 'exchanges'}`;
  if (rating === null) return count;
  return `${count}, ${rating} stars from ${String(reviews)} ${reviews === 1 ? 'review' : 'reviews'}`;
}

function Profile({ student }: { student: Student }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const { preferred_name: name, username, styles: tags, items, is_me, is_blocked } = student;
  const unblock = useChangeItems(() => blockStudent(username, false));
  return (
    <Screen
      onBack={goBack}
      actions={
        !is_me &&
        !is_blocked && (
          <IconButton label={`Options for ${name}`} icon="more" onPress={() => setOpen(true)} />
        )
      }
    >
      <View style={styles.person}>
        <View style={[styles.avatar, { backgroundColor: theme.bgTertiary }]}>
          <AppText aria-hidden kind="titleLg" maxFontSizeMultiplier={1.3}>
            {name.slice(0, 1).toUpperCase()}
          </AppText>
        </View>
        <AppText kind="titleLg" heading>
          {name}
        </AppText>
        <View style={styles.handle}>
          <AppText kind="bodySm" color="textSecondary">
            {`@${username}`}
          </AppText>
          <Icon name="shield" size={16} color="textSecondary" />
          <AppText kind="bodySm" color="textSecondary">
            Student
          </AppText>
        </View>
      </View>
      {student.about !== '' && <AppText>{student.about}</AppText>}
      <AppText kind="bodySm" color="textSecondary">
        {numberWords(student)}
      </AppText>
      {tags.length > 0 && (
        <View style={styles.tags}>
          {tags.map((tag) => (
            <View key={tag} style={[styles.tag, { backgroundColor: theme.bgSecondary }]}>
              <AppText kind="captionStrong">{tag}</AppText>
            </View>
          ))}
        </View>
      )}
      {is_blocked ? (
        <>
          <Banner
            tone="info"
            title={`You blocked ${name}`}
            text="Neither of you can see the items of the other."
          />
          <ProblemBanner problem={unblock.error} />
          <Button
            look="secondary"
            label="Unblock"
            loading={unblock.isPending}
            onPress={() => unblock.mutate()}
          />
        </>
      ) : (
        <View style={styles.closet}>
          <AppText kind="titleSm" heading>
            Closet
          </AppText>
          {items.length > 0 ? (
            <ItemGrid items={items} />
          ) : (
            <Card tinted>
              <AppText kind="bodySm">There are no items at the moment.</AppText>
            </Card>
          )}
        </View>
      )}
      {!is_blocked && student.reviews.length > 0 && (
        <View style={styles.closet}>
          <AppText kind="titleSm" heading>
            Reviews
          </AppText>
          {student.reviews.map(({ id, name: writer, stars, tags: good, comment, written_at }) => (
            <Card key={id}>
              <Stars count={stars} />
              {comment !== '' && <AppText>{comment}</AppText>}
              {good.length > 0 && <AppText kind="bodySm">{good.join(', ')}</AppText>}
              <AppText kind="caption" color="textSecondary">
                {`${writer}, ${dayWords(written_at)}`}
              </AppText>
            </Card>
          ))}
        </View>
      )}
      <Sheet visible={open} title="Options" onClose={() => setOpen(false)}>
        <LinkRow
          icon="flag"
          title="Report this student"
          onPress={() => {
            setOpen(false);
            router.push(`/report?student=${username}`);
          }}
        />
        <LinkRow
          danger
          icon="block"
          title="Block this student"
          onPress={() => {
            setOpen(false);
            router.push(`/students/block?username=${username}`);
          }}
        />
      </Sheet>
    </Screen>
  );
}

const consequences: readonly (readonly [IconName, string])[] = [
  ['chat', 'This student can no longer contact you or see your items.'],
  ['offline', 'You will no longer see the items of this student.'],
  ['bell', 'This student is not informed.'],
];

/** Figma 17.15. */
export function BlockScreen({ username }: { username: string }) {
  const block = useChangeItems(() => blockStudent(username, true));
  return (
    <Screen
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={block.error} />
          <Button
            look="danger"
            label="Block this student"
            loading={block.isPending}
            onPress={() => block.mutate(undefined, { onSuccess: () => enter('/home') })}
          />
          <Button
            look="secondary"
            label="Report this student instead"
            onPress={() => router.replace(`/report?student=${username}`)}
          />
          <Button look="quiet" label="Go back" onPress={goBack} />
        </>
      }
    >
      <Heading title="Would you like to block this student?" text={`@${username}`} />
      <View style={styles.points}>
        {consequences.map(([icon, title]) => (
          <InfoRow key={icon} icon={icon} title={title} />
        ))}
      </View>
    </Screen>
  );
}

/** Figma 16.16. */
export function BlockedScreen() {
  const unblock = useChangeItems((username: string) => blockStudent(username, false));
  return (
    <QueryGate query={useBlockedStudents()} title="Blocked students">
      {(students) => (
        <Screen title="Blocked students" onBack={goBack}>
          <ProblemBanner problem={unblock.error} />
          {students.length === 0 && (
            <EmptyState
              icon="block"
              title="You have not blocked anyone"
              text="You can block a student from the menu of the profile."
            />
          )}
          {students.map(({ username, preferred_name, blocked_at }) => (
            <View key={username} style={styles.blocked}>
              <View style={styles.words}>
                <AppText kind="bodyStrong">{preferred_name}</AppText>
                <AppText kind="bodySm" color="textSecondary">
                  {`@${username}, blocked on ${dayWords(blocked_at)}`}
                </AppText>
              </View>
              <Button
                small
                look="secondary"
                label="Unblock"
                loading={unblock.isPending && unblock.variables === username}
                onPress={() => unblock.mutate(username)}
              />
            </View>
          ))}
          {students.length > 0 && (
            <AppText kind="bodySm" color="textSecondary">
              Students are not informed that you blocked them.
            </AppText>
          )}
        </Screen>
      )}
    </QueryGate>
  );
}

const styles = StyleSheet.create({
  person: { gap: space[4] },
  avatar: {
    width: 88,
    height: 88,
    marginBottom: space[12],
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  tag: { paddingVertical: space[4], paddingHorizontal: space[12], borderRadius: radius.full },
  closet: { gap: space[12] },
  points: { gap: space[16] },
  blocked: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[12] },
  words: { flex: 1, minWidth: 160, gap: space[2] },
});
