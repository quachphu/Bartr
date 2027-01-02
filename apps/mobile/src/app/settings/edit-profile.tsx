import { AnswerRows } from '@/features/preferences/answer-rows';
import { EditProfileScreen } from '@/features/profile/edit-profile-screen';

export default function EditProfileRoute() {
  return <EditProfileScreen answers={(preferences) => <AnswerRows preferences={preferences} />} />;
}
