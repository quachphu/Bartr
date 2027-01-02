import type { Page } from '@playwright/test';

import { becomeMember, button, expect, expectGoodScreen, heading, test } from './practice';

test.use({ own: true });
test.setTimeout(90_000);

const photo = (name: string) => `assets/photos/${name}.jpg`;
const chip = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const kind = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true });
const openTab = (page: Page, name: string) => page.getByRole('tab', { name }).click();

async function choosePhotos(page: Page, press: string, ...names: string[]) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    button(page, press).click(),
  ]);
  await chooser.setFiles(names.map(photo));
}

async function addTwoPhotos(page: Page) {
  await button(page, 'Add a photo').click();
  await choosePhotos(page, 'Choose from my photos', 'navy-blazer', 'green-hoodie');
  await expect(button(page, 'Back photo')).toBeVisible();
}

async function fillIn(page: Page, title: string) {
  await addTwoPhotos(page);
  await page.getByLabel('Title', { exact: true }).fill(title);
  await chip(page, 'Knit').click();
  await chip(page, 'M').click();
  await chip(page, 'Green').click();
  await chip(page, 'Like new').click();
}

/** Without AI, from the List tab to the form. */
async function openForm(page: Page) {
  await openTab(page, 'List');
  // After the first answer about AI, this tab begins with its own short page.
  await button(page, 'Fill in the details myself').or(button(page, 'Begin')).click();
  await expect(heading(page, 'Please describe your item')).toBeVisible();
}

async function publishGift(page: Page, title: string) {
  await openForm(page);
  await fillIn(page, title);
  await button(page, 'Continue').click();
  await button(page, 'Give away').click();
  await kind(page, 'Mon').click();
  await button(page, 'View preview').click();
  await kind(page, 'I confirm that this item belongs to me and is genuine').click();
  await button(page, 'Publish').click();
  await expect(heading(page, 'Your gift is published')).toBeVisible();
}

test('with AI: photos, a checked draft, a swap, and a guest sees the item', async ({
  page,
  backend,
}) => {
  await becomeMember(page, backend);
  await expect(button(page, 'Add your first item')).toBeVisible();
  await openTab(page, 'List');
  await expect(heading(page, 'Would you like AI to prepare a draft?')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Allow and continue').click();

  await expect(heading(page, 'Photo 1 of 3')).toBeVisible();
  await expect(button(page, 'Take photo')).toBeEnabled();
  await expectGoodScreen(page);
  await button(page, 'Take photo').click();
  await expect(heading(page, 'Photo 2 of 3')).toBeVisible();
  await choosePhotos(page, 'Library', 'navy-blazer');
  await expect(heading(page, 'Photo 3 of 3')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Back, done' })).toBeVisible();
  await expectGoodScreen(page);
  await choosePhotos(page, 'Library', 'navy-blazer');

  await expect(heading(page, 'Your draft is ready')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'View the draft').click();
  await expect(heading(page, 'Please review the stitched fields')).toBeVisible();
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Navy wool blazer');
  await expect(button(page, 'Continue')).toBeDisabled();
  await expect(page.getByText('Please add the size and the condition to continue.')).toBeVisible();
  await expectGoodScreen(page);
  await chip(page, 'M').click();
  await chip(page, 'Good').click();
  await expect(page.getByText(/You changed the size from L to M/)).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Continue').click();

  await expect(heading(page, 'How would you like to offer this item?')).toBeVisible();
  await expect(button(page, 'Sell')).toBeHidden();
  await expectGoodScreen(page);
  await button(page, 'Swap').click();
  await kind(page, 'Coats').click();
  await kind(page, 'M').click();
  await page.getByLabel('Your wish, optional').fill('A warm coat');
  await expectGoodScreen(page);
  await button(page, 'View preview').click();

  await expect(heading(page, 'Swap only')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Publish').click();
  await expect(page.getByRole('alert')).toContainText('Please confirm this before you publish.');
  await kind(page, 'I confirm that this item belongs to me and is genuine').click();
  await button(page, 'Publish').click();
  await expect(heading(page, 'Your listing is published')).toBeVisible();
  await expectGoodScreen(page);

  await button(page, 'View my listing').click();
  await expect(page.getByText('Navy wool blazer')).toBeVisible();
  await expect(button(page, 'Change my listing')).toBeVisible();
  await button(page, 'Navy wool blazer, photo 1 of 3').click();
  await expect(page.getByRole('dialog', { name: 'Photo' })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Next photo').click();
  await expect(page.getByText('2 of 3').last()).toBeVisible();
  await button(page, 'Close').last().click();
  await button(page, 'Back').click();
  await button(page, 'Go to Home').click();
  await expect(button(page, 'Navy wool blazer, Swap only, Size M')).toBeVisible();
  await expectGoodScreen(page);

  // A guest sees the item, and never who shares it.
  await page.evaluate(() => localStorage.clear());
  await page.goto('/home');
  await button(page, 'Navy wool blazer, Swap only, Size M').click();
  await expect(page.getByText('Create an account to see who shares this')).toBeVisible();
  await expect(page.getByText(/Maya/)).toBeHidden();
  await expectGoodScreen(page);
  await button(page, 'Continue browsing').click();
  await chip(page, 'Free').click();
  await expect(heading(page, 'No free items today')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Show all items').click();
  await openTab(page, 'List');
  await expect(heading(page, 'Your items are welcome here')).toBeVisible();
  await expectGoodScreen(page);
});

test('by hand: a gift without a price, and the owner changes, pauses and removes it', async ({
  page,
  backend,
}) => {
  await becomeMember(page, backend);
  await openForm(page);
  await expect(page.getByText('AI is not used for this listing')).toBeVisible();
  await expectGoodScreen(page);
  await fillIn(page, 'Green hoodie');
  await expectGoodScreen(page);
  await button(page, 'Continue').click();
  await button(page, 'Give away').click();
  await expect(page.getByText('No price, no fee, no return date')).toBeVisible();
  await expect(page.getByText(/\$/)).toBeHidden();
  await kind(page, 'Mon').click();
  await kind(page, 'Wed').click();
  await page.getByRole('switch').first().click();
  await expectGoodScreen(page);
  await button(page, 'View preview').click();
  await expect(page.getByText('Monday and Wednesday')).toBeVisible();
  await expectGoodScreen(page);
  await kind(page, 'I confirm that this item belongs to me and is genuine').click();
  await button(page, 'Publish').click();
  await expect(heading(page, 'Your gift is published')).toBeVisible();
  await button(page, 'Close').click();

  await openTab(page, 'Profile');
  await expect(heading(page, 'My items')).toBeVisible();
  await expectGoodScreen(page);
  await page.getByRole('button', { name: /^My items/ }).click();
  await expect(page.getByRole('button', { name: /^Green hoodie, Open until/ })).toBeVisible();
  await expectGoodScreen(page);
  await page.getByRole('button', { name: /^Green hoodie/ }).click();
  await expect(heading(page, 'Green hoodie')).toBeVisible();
  await expectGoodScreen(page);

  await button(page, 'Edit details or photos').click();
  await expect(button(page, 'Save changes')).toBeDisabled();
  await page.getByLabel('Title', { exact: true }).fill('Forest green hoodie');
  await expectGoodScreen(page);
  await button(page, 'Back').last().click();
  await expect(page.getByRole('dialog', { name: 'Leave without saving?' })).toBeVisible();
  await button(page, 'Continue editing').click();
  await button(page, 'Save changes').click();
  await expect(heading(page, 'Forest green hoodie')).toBeVisible();

  await button(page, 'Change how it can be exchanged').click();
  await button(page, 'Swap').click();
  await kind(page, 'Anything').click();
  await kind(page, 'Any size').click();
  await button(page, 'Save changes').click();
  await expect(page.getByText('Swap only').last()).toBeVisible();

  await page.getByRole('button', { name: /^Pause this listing/ }).click();
  await expect(page.getByRole('dialog', { name: 'Pause this listing?' })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Pause this listing').click();
  await expect(page.getByText('Your listing is paused')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Make it visible again').click();
  await expect(page.getByText('Your listing is paused')).toBeHidden();

  await button(page, 'Remove this listing').click();
  await chip(page, 'I listed it by mistake').click();
  await expectGoodScreen(page);
  await button(page, 'Remove this listing').last().click();
  await expect(page.getByRole('dialog', { name: 'Remove this listing?' })).toBeVisible();
  await button(page, 'Remove').click();
  await expect(heading(page, 'You have not listed an item yet')).toBeVisible();
  await expectGoodScreen(page);
});

test('a missing label: measurements, or a size from another country', async ({ page, backend }) => {
  await becomeMember(page, backend);
  await openForm(page);
  await button(page, 'The label is missing or not clear').click();
  await expect(heading(page, 'About the label')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'It is blurred or worn').click();
  await expect(heading(page, 'Let us try the label once more')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Continue without the label').click();
  await chip(page, 'Not sure').first().click();
  await expect(button(page, 'Use these details')).toBeDisabled();
  await page.getByLabel('Width in inches').fill('20');
  await page.getByLabel('Length in inches').fill('900');
  await expect(page.getByText('Please enter a number from 1 to 100.')).toBeVisible();
  await expectGoodScreen(page);
  await page.getByLabel('Length in inches').fill('28.5');
  await button(page, 'How to measure').click();
  await expect(page.getByRole('dialog', { name: 'How to measure' })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'I understand').click();
  await chip(page, 'M').click();
  await button(page, 'Use these details').click();
  await expect(heading(page, 'Please describe your item')).toBeVisible();
  await expect(page.getByText(/Students will see “About M”/)).toBeVisible();

  await button(page, 'The label is missing or not clear').click();
  await button(page, 'It shows a size from another country').click();
  await page.getByLabel('Size on the label').fill('48');
  await expect(chip(page, 'M')).toBeChecked();
  await expectGoodScreen(page);
  await button(page, 'Use this size').click();
  await expect(page.getByPlaceholder('For example: 32 or US 9')).toHaveValue('M/EU 48');
});

test('a lost connection keeps everything, and a draft can wait', async ({ page, backend }) => {
  await becomeMember(page, backend);
  await openForm(page);
  await fillIn(page, 'Green hoodie');
  await button(page, 'Close').click();
  await expect(page.getByRole('dialog', { name: /save this draft/ })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Save and close').click();
  await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible();

  // The app was closed and opened again.
  await page.goto('/');
  await expect(button(page, 'Finish your listing, Green hoodie')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Finish your listing, Green hoodie').click();
  await button(page, 'Continue').click();
  await button(page, 'Give away').click();
  await kind(page, 'Fri').click();
  await button(page, 'View preview').click();
  await kind(page, 'I confirm that this item belongs to me and is genuine').click();

  await page.route('**/rpc/publish_item_v1', (route) => route.abort());
  await button(page, 'Publish').click();
  await expect(heading(page, 'Your listing is not published yet')).toBeVisible();
  await expectGoodScreen(page);
  await page.unroute('**/rpc/publish_item_v1');
  await button(page, 'Try again').click();
  await expect(heading(page, 'Your gift is published')).toBeVisible();

  await openTabAfterClose(page);
  await page.goto('/my-items?show=drafts');
  await expect(heading(page, 'You have no drafts')).toBeVisible();
  await expectGoodScreen(page);
});

async function openTabAfterClose(page: Page) {
  await button(page, 'Go to Home').click();
  await expect(button(page, 'Green hoodie, Free, Size M')).toBeVisible();
}

test('a draft can be deleted, and a logout leaves nothing on the phone', async ({
  page,
  backend,
}) => {
  await becomeMember(page, backend);
  await openForm(page);
  await page.getByLabel('Title', { exact: true }).fill('Red dress');
  await button(page, 'Close').click();
  await button(page, 'Save and close').click();
  await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible();
  await page.goto('/my-items?show=drafts');
  await expect(button(page, 'Red dress, Not finished')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Delete the draft “Red dress”').click();
  await expect(page.getByRole('dialog', { name: 'Delete this draft?' })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Delete the draft').click();
  await expect(heading(page, 'You have no drafts')).toBeVisible();

  await page.goto('/home');
  await openForm(page);
  await page.getByLabel('Title', { exact: true }).fill('Blue shirt');
  await page.goto('/settings');
  await button(page, 'Log out').click();
  await expect(page.getByText(/Your drafts on this phone will be deleted/)).toBeVisible();
  await button(page, 'Log out').last().click();
  await expect(button(page, 'Begin the tour')).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Blue shirt');
});

test('another student sees the owner, and a removed item says so', async ({ page, backend }) => {
  await becomeMember(page, backend, 'Maya');
  await publishGift(page, 'Green hoodie');
  await button(page, 'View my listing').click();
  await expect(button(page, 'Change my listing')).toBeVisible();
  const address = page.url();

  await page.evaluate(() => localStorage.clear());
  await becomeMember(page, backend, 'Noor');
  await button(page, 'Green hoodie, Free, Size M').click();
  await expect(page.getByText('Maya', { exact: true })).toBeVisible();
  await expect(button(page, 'Change my listing')).toBeHidden();
  await expectGoodScreen(page);

  await page.goto(address.replace(/[^/]+$/, '00000000-0000-4000-8000-000000000000'));
  await expect(heading(page, 'This item is not available any more')).toBeVisible();
  await expectGoodScreen(page);
});

test('the AI setting can be changed at any time', async ({ page, backend }) => {
  await becomeMember(page, backend);
  await openTab(page, 'Profile');
  await button(page, /^Settings/).click();
  await button(page, 'AI for new listings, Off').click();
  await page.getByRole('switch', { name: 'Use AI for new listings' }).click();
  await expect(page.getByRole('switch', { name: 'Use AI for new listings' })).toBeChecked();
  await expectGoodScreen(page);
  await button(page, 'Back').click();
  await expect(button(page, 'AI for new listings, On')).toBeVisible();
  await button(page, 'Back').click();
  await openTab(page, 'List');
  await expect(heading(page, 'List an item')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Take photos').click();
  await expect(heading(page, 'Photo 1 of 3')).toBeVisible();
});

test('without a camera, photos come from the library', async ({ page, backend }) => {
  await page.addInitScript(() => {
    const refuse = () => Promise.reject(new DOMException('No', 'NotAllowedError'));
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: refuse });
    Object.defineProperty(navigator.permissions, 'query', {
      value: async () => ({ state: 'denied' }),
    });
  });
  await becomeMember(page, backend);
  await openTab(page, 'List');
  await button(page, 'Allow and continue').click();
  await expect(heading(page, 'BARTR has no access to the camera')).toBeVisible();
  await expectGoodScreen(page);
  await choosePhotos(page, 'Choose from my photos', 'navy-blazer');
  await expect(page.getByRole('radio', { name: 'Front, done' })).toBeVisible();
});

test.describe('when AI cannot help', () => {
  test.use({ aiAnswer: { shows: 'something_else' } });

  test('the form by hand is one press away', async ({ page, backend }) => {
    await becomeMember(page, backend);
    await openTab(page, 'List');
    await button(page, 'Allow and continue').click();
    for (const step of ['1', '2', '3']) {
      await expect(heading(page, `Photo ${step} of 3`)).toBeVisible();
      await choosePhotos(page, 'Library', 'navy-blazer');
    }
    await expect(heading(page, 'We could not recognize a single item')).toBeVisible();
    await expectGoodScreen(page);

    // A new photo is read again at once.
    await button(page, 'Take a new photo').click();
    await expect(heading(page, 'Add a photo')).toBeVisible();
    await choosePhotos(page, 'Library', 'green-hoodie');
    await expect(heading(page, 'Add a photo')).toBeHidden();
    await expect(heading(page, 'We could not recognize a single item').last()).toBeVisible();

    await button(page, 'Fill in the details myself').last().click();
    await expect(button(page, 'Front photo')).toBeVisible();
    await expect(heading(page, 'Please describe your item')).toBeVisible();
  });
});
