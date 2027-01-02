import { askStripe, BackendError, changeItem, publishItem, saveDays, sendPhoto } from './backend';
import { readPhoto } from './draft-files';
import { changeDraft, currentDraft, deleteDraft } from './draft-store';
import { itemOf } from './item-draft';

/** Sends photos that are not on the server yet. What arrived is remembered, so a second try is shorter. */
async function sendPhotos(): Promise<void> {
  const { photos } = currentDraft();
  const results = await Promise.allSettled(
    photos.map(async (photo) =>
      photo.id || !photo.file
        ? photo
        : { ...photo, id: (await sendPhoto(await readPhoto(photo.file))).id },
    ),
  );
  changeDraft({
    photos: photos.map((photo, index) => {
      const result = results[index];
      return result?.status === 'fulfilled' ? result.value : photo;
    }),
  });
  const failed = results.find((result) => result.status === 'rejected');
  if (failed) throw failed.reason;
}

const send = () => {
  const draft = currentDraft();
  const item = itemOf(draft);
  return draft.itemId ? changeItem(draft.itemId, item) : publishItem(draft.key, item);
};

/** Publishes the draft, or saves the changes of a published item. Returns the id of the item. */
export async function publishDraft(): Promise<string> {
  await sendPhotos();
  const { way, hours, blockedDays } = currentDraft();
  if (way === 'sell' || way === 'borrow') await askStripe();
  let answer: { id: string };
  try {
    answer = await send();
  } catch (problem) {
    if (!(problem instanceof BackendError) || problem.code !== 'photo_unknown') throw problem;
    // The server deletes photos that waited for more than a day. They are still on this phone.
    changeDraft({
      photos: currentDraft().photos.map(({ part, file, id }) =>
        file ? { part, file } : { part, id },
      ),
    });
    await sendPhotos();
    answer = await send();
  }
  if (way === 'borrow') await saveDays(answer.id, blockedDays, hours);
  deleteDraft(currentDraft().key);
  return answer.id;
}
