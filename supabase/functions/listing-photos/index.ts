import { ask, database, studentOf } from '../_shared/connect.ts';
import { handleListingPhoto } from './handler.ts';

const files = database.storage.from('listing-photos');
const fileOf = (photo: string) => `${photo}.jpg`;

Deno.serve((request) =>
  handleListingPhoto(request, {
    studentOf,
    newPhoto: (student) => ask<string>('new_photo_v1', { p_student: student }),
    store: async (photo, bytes) => {
      const { error } = await files.upload(fileOf(photo), bytes, {
        contentType: 'image/jpeg',
        // One day. After that, a deleted photo is also gone from the copies near the students.
        cacheControl: '86400',
      });
      if (error) throw error;
    },
    photoStored: (photo) => ask('photo_stored_v1', { p_photo: photo }),
    photosToDelete: () => ask<string[]>('photos_to_delete_v1'),
    removeFiles: async (photos) => {
      const { error } = await files.remove(photos.map(fileOf));
      if (error) throw error;
    },
    photosDeleted: (photos) => ask('photos_deleted_v1', { p_photos: photos }),
    afterAnswer: (work) => EdgeRuntime.waitUntil(work),
  }),
);
