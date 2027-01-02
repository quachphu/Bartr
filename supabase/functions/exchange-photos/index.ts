import { ask, database, studentOf } from '../_shared/connect.ts';
import { handleExchangePhoto } from './handler.ts';

const files = database.storage.from('exchange-photos');
const fileOf = (photo: string) => `${photo}.jpg`;
const linkLifeSeconds = 600;

Deno.serve((request) =>
  handleExchangePhoto(request, {
    studentOf,
    newPhoto: (student, place) =>
      'case' in place
        ? ask<string>('new_case_photo_v1', { p_student: student, p_case: place.case })
        : ask<string>('new_exchange_photo_v1', {
            p_student: student,
            p_exchange: place.exchange,
            p_item: place.item,
          }),
    photoStored: (photo) => ask('exchange_photo_stored_v1', { p_photo: photo }),
    photos: (student, place) =>
      'case' in place
        ? ask('case_photos_v1', { p_student: student, p_case: place.case })
        : ask('exchange_photos_v1', { p_student: student, p_exchange: place.exchange }),
    store: async (photo, bytes) => {
      const { error } = await files.upload(fileOf(photo), bytes, { contentType: 'image/jpeg' });
      if (error) throw error;
    },
    shortLinks: async (photos) => {
      const { data, error } = await files.createSignedUrls(photos.map(fileOf), linkLifeSeconds);
      if (error) throw error;
      return data.map(({ signedUrl }) => signedUrl);
    },
  }),
);
