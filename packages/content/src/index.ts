/** Texts that the app and the website both show. One source, so they never disagree. */
export * from './help.ts';
export * from './item-words.ts';
export * from './policies.ts';

export const websiteAddress = 'https://bartrinc.com';
/** The public page of an item. It never names the owner or a meetup place. */
export const itemAddress = (id: string) => `${websiteAddress}/items/${id}`;
export const contactEmail = 'contact@bartrinc.com';
