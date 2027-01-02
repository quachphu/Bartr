import { ask, database } from '../_shared/connect.ts';
import { handleApplication } from './handler.ts';

const files = database.storage.from('resumes');
const mimeOf = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

// Applicants have no account, so this door is open. The database counts how many come in a day.
Deno.serve((request) =>
  handleApplication(request, {
    newApplication: (key, application) =>
      ask('new_application_v1', { p_key: key, p_application: application }),
    store: async (id, type, bytes) => {
      const { error } = await files.upload(`${id}.${type}`, bytes, {
        contentType: mimeOf[type],
        upsert: true,
      });
      if (error) throw error;
    },
    resumeStored: (id) => ask('resume_stored_v1', { p_id: id }),
  }),
);
