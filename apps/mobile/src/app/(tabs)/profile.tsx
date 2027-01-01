import { AnswerRows } from '@/features/preferences/answer-rows';
import { ProfileScreen } from '@/features/profile/profile-screen';

export default function ProfileRoute() {
  return <ProfileScreen answers={(preferences) => <AnswerRows preferences={preferences} />} />;
}
