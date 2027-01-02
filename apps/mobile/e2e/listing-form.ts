import type { Page } from '@playwright/test';

import { button, expect, heading } from './practice';

export const photo = (name: string) => `assets/photos/${name}.jpg`;
export const chip = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
export const kind = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true });
export const openTab = (page: Page, name: string) => page.getByRole('tab', { name }).click();

export async function choosePhotos(page: Page, press: string, ...names: string[]) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    button(page, press).click(),
  ]);
  await chooser.setFiles(names.map(photo));
}

export async function addTwoPhotos(page: Page) {
  await button(page, 'Add a photo').click();
  await choosePhotos(page, 'Choose from my photos', 'navy-blazer', 'green-hoodie');
  await expect(button(page, 'Back photo')).toBeVisible();
}

export async function fillIn(page: Page, title: string) {
  await addTwoPhotos(page);
  await page.getByLabel('Title', { exact: true }).fill(title);
  await chip(page, 'Knit').click();
  await chip(page, 'M').click();
  await chip(page, 'Green').click();
  await chip(page, 'Like new').click();
}

/** Without AI, from the List tab to the form. */
export async function openForm(page: Page) {
  await openTab(page, 'List');
  // After the first answer about AI, this tab begins with its own short page.
  await button(page, 'Fill in the details myself').or(button(page, 'Begin')).click();
  await expect(heading(page, 'Please describe your item')).toBeVisible();
}
