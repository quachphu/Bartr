import { ask, database, signInClient, userOf } from '../_shared/connect.ts';
import { handleDeleteAccount } from './handler.ts';

Deno.serve((request) =>
  handleDeleteAccount(request, {
    whoIs: async (sent) => {
      const user = await userOf(sent);
      return user?.email ? { id: user.id, email: user.email } : null;
    },
    isRightCode: async (email, token) => {
      const { error } = await signInClient().auth.verifyOtp({ email, token, type: 'email' });
      if (error && error.code !== 'otp_expired') throw error;
      return !error;
    },
    leave: (student, why) => ask('leave_v1', { p_student: student, p_why: why }),
    deleteUser: async (student) => {
      const { error } = await database.auth.admin.deleteUser(student);
      if (error) throw error;
    },
  }),
);
