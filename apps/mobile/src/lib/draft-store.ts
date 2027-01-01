import { randomUUID } from 'expo-crypto';
import { useSyncExternalStore } from 'react';

import { photoUrl, type OwnItem, type PhotoPart } from './backend';
import { deletePhoto, keepPhoto, readDrafts, uriOfFile, writeDrafts } from './draft-files';
import {
  blankDraft,
  draftOf,
  hasContent,
  maxPhotos,
  type DraftPhoto,
  type ItemDraft,
} from './item-draft';

type Store = { readonly current: ItemDraft; readonly saved: readonly ItemDraft[] };

const newDraft = () => blankDraft(randomUUID(), randomUUID());

function load(): readonly ItemDraft[] {
  try {
    const drafts = JSON.parse(readDrafts() ?? '[]') as ItemDraft[];
    // An older version of the app may have saved fewer fields.
    return drafts.map((draft) => ({ ...newDraft(), ...draft }));
  } catch {
    return [];
  }
}

let store: Store | undefined;
const listeners = new Set<() => void>();
const read = (): Store => (store ??= { current: newDraft(), saved: load() });
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function write(next: Store): void {
  const savedBefore = read().saved;
  store = next;
  if (next.saved !== savedBefore) writeDrafts(JSON.stringify(next.saved));
  for (const listener of listeners) listener();
}

/** The listing on the screen now. It is saved on this phone after every change. */
export const useDraft = () => useSyncExternalStore(subscribe, () => read().current);
export const useSavedDrafts = () => useSyncExternalStore(subscribe, () => read().saved);

export function changeDraft(changes: Partial<ItemDraft>): void {
  const { current, saved } = read();
  const draft = { ...current, ...changes };
  const others = saved.filter(({ key }) => key !== draft.key);
  // A published item that is being changed stays as it is on the server, so there is nothing to save here.
  const keeps = draft.itemId === undefined && hasContent(draft);
  write({ current: draft, saved: keeps ? [draft, ...others] : saved });
}

export const startDraft = () => write({ ...read(), current: newDraft() });
export const startChange = (item: OwnItem) =>
  write({ ...read(), current: draftOf(item, randomUUID(), randomUUID()) });
export function openDraft(key: string): void {
  const draft = read().saved.find((saved) => saved.key === key);
  if (draft) write({ ...read(), current: draft });
}

const deleteFiles = (photos: readonly DraftPhoto[]) => {
  for (const { file } of photos) if (file) deletePhoto(file);
};

export function deleteDraft(key: string): void {
  const { current, saved } = read();
  deleteFiles(saved.find((draft) => draft.key === key)?.photos ?? []);
  write({
    current: current.key === key ? newDraft() : current,
    saved: saved.filter((draft) => draft.key !== key),
  });
}

/** After a logout, the next person on this phone finds nothing. */
export function deleteAllDrafts(): void {
  for (const { photos } of read().saved) deleteFiles(photos);
  write({ current: newDraft(), saved: [] });
}

const single: readonly PhotoPart[] = ['front', 'back', 'label'];

/** Front, back and label exist once, so a new one replaces the old one. AI must look again. */
export async function addPhoto(part: PhotoPart, uri: string): Promise<void> {
  const file = await keepPhoto(uri);
  const { photos } = read().current;
  const isSingle = single.includes(part);
  const old = isSingle ? photos.filter((photo) => photo.part === part) : [];
  if (old.length === 0 && photos.length >= maxPhotos) return deletePhoto(file);
  deleteFiles(old);
  const next = [...photos.filter((photo) => !old.includes(photo)), { part, file }];
  changeDraft({ photos: inOrder(next), aiKey: randomUUID() });
}

export function removePhoto(photo: DraftPhoto): void {
  deleteFiles([photo]);
  changeDraft({
    photos: read().current.photos.filter((other) => other !== photo),
    aiKey: randomUUID(),
  });
}

const order: readonly PhotoPart[] = ['front', 'back', 'label', 'more', 'damage'];
const inOrder = (photos: readonly DraftPhoto[]) =>
  [...photos].sort((one, two) => order.indexOf(one.part) - order.indexOf(two.part));

export const photoSource = ({ file, id }: DraftPhoto) =>
  file ? uriOfFile(file) : photoUrl(id ?? '');
export const currentDraft = () => read().current;
