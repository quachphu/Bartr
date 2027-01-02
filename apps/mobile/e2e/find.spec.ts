import {
  becomeMember,
  button,
  expect,
  expectGoodScreen,
  heading,
  newMember,
  share,
  test,
} from './practice';

test.use({ own: true });
test.setTimeout(90_000);

test('a student searches, filters, saves an item and a search, and gets an alert', async ({
  page,
  backend,
}) => {
  const { student: priya } = await newMember(backend, 'Priya');
  await share(priya, { title: 'Camel wool coat', size: 'S' });
  await share(priya, { title: 'Cream wool sweater', type: 'Knit', photo: 'cream-sweater' });
  await share(priya, { title: 'Black slip dress', type: 'Dress', photo: 'black-dress' });
  await becomeMember(page, backend);
  await expect(button(page, 'Camel wool coat, Swap only, Size S')).toBeVisible();
  await expectGoodScreen(page);

  await button(page, 'Search clothes').click();
  await expect(heading(page, 'Browse by type')).toBeVisible();
  await expectGoodScreen(page);
  await page.getByLabel('Search clothes').last().fill('wool');
  await page.keyboard.press('Enter');
  await expect(page.getByText('2 items')).toBeVisible();
  await expect(button(page, 'Black slip dress, Swap only, Size M')).toBeHidden();
  await expectGoodScreen(page);

  await button(page, 'Filters').click();
  await page.getByRole('checkbox', { name: 'S', exact: true }).click();
  await expect(button(page, 'Show 1 item')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Show 1 item').click();
  await expect(button(page, 'Filters: 1')).toBeVisible();
  await expect(button(page, 'Cream wool sweater, Swap only, Size M')).toBeHidden();
  await button(page, 'Sort').click();
  await expect(page.getByRole('dialog', { name: 'Sort by' })).toBeVisible();
  await expectGoodScreen(page);
  await page.getByRole('radio', { name: 'Newest first' }).click();

  await button(page, 'Save this search').click();
  await button(page, 'This search is saved, We will inform you about new items').click();
  await expect(heading(page, 'Saved searches')).toBeVisible();
  await expect(button(page, 'Wool, size S, No new items')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Back').click();

  await button(page, 'Save Camel wool coat').click();
  await expect(button(page, 'Save Camel wool coat')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Back').click();
  await expect(button(page, 'wool')).toBeVisible();
  await expectGoodScreen(page);

  // Another student adds a match. The bell on Home says so.
  await share(priya, { title: 'Blue wool scarf', type: 'Other', size: 'S', photo: 'navy-blazer' });
  await page.goto('/home');
  await button(page, 'Notifications, new').click();
  await expect(page.getByText('A new item fits your search')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'New: A new item fits your search, Blue wool scarf, Now').click();
  await expect(page.getByText('Worn a few times.')).toBeVisible();
  await button(page, 'Back').click();
  await button(page, 'Back').click();
  await expect(button(page, 'Notifications')).toBeVisible();

  await button(page, 'Saved').click();
  // Home shows the same coat, so wait for the page itself.
  await expect(button(page, 'Saved searches')).toBeVisible();
  await expect(button(page, 'Camel wool coat, Swap only, Size S')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Saved searches').click();
  await button(page, 'Wool, size S, 1 new item').click();
  await expect(page.getByText('2 items')).toBeVisible();
  await button(page, 'Back').click();
  await button(page, 'Remove “Wool, size S”').click();
  await expect(heading(page, 'No saved searches yet')).toBeVisible();
  await expectGoodScreen(page);
});

test('a student hides an item, and blocks and unblocks another student', async ({
  page,
  backend,
}) => {
  const { student: priya } = await newMember(backend, 'Priya');
  await share(priya, { title: 'Camel wool coat' });
  await share(priya, { title: 'Black slip dress', type: 'Dress', photo: 'black-dress' });
  await becomeMember(page, backend);

  await button(page, 'Black slip dress, Swap only, Size M').click();
  await button(page, 'Options for Black slip dress').click();
  await expect(page.getByRole('dialog', { name: 'Options for this item' })).toBeVisible();
  await expect(button(page, 'Copy the link')).toBeVisible();
  await expect(button(page, 'Share in another app')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Hide this item, You will not see it again').click();
  await expect(button(page, 'Camel wool coat, Swap only, Size M')).toBeVisible();
  await expect(button(page, 'Black slip dress, Swap only, Size M')).toBeHidden();

  await button(page, 'Camel wool coat, Swap only, Size M').click();
  await button(page, 'Priya, @priya.wears').click();
  await expect(heading(page, 'Closet')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Options for Priya').click();
  await button(page, 'Block this student').click();
  await expect(heading(page, 'Would you like to block this student?')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Block this student').click();
  await expect(heading(page, 'BARTR is new at your campus')).toBeVisible();

  await page.getByRole('tab', { name: 'Profile' }).click();
  await button(page, /^Settings/).click();
  await button(page, 'Privacy and safety').click();
  // "Settings" has a row with the same name, so wait until it is gone.
  await expect(heading(page, 'Settings')).toBeHidden();
  await button(page, 'Blocked students').click();
  await expect(page.getByText(/@priya.wears, blocked on/)).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Unblock').click();
  await expect(heading(page, 'You have not blocked anyone')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Back').click();
  await expect(heading(page, 'Privacy and safety')).toBeVisible();
  await button(page, 'Back').click();
  await button(page, 'Back').click();
  await button(page, 'View my profile as others see it').click();
  await expect(page.getByText('There are no items at the moment.')).toBeVisible();
  await expectGoodScreen(page);
});

test('a guest searches without an account', async ({ page, backend }) => {
  const { student: priya } = await newMember(backend, 'Priya');
  await share(priya, { title: 'Camel wool coat' });
  await page.goto('/home');
  await button(page, 'Search clothes').click();
  await button(page, 'Coats').click();
  await expect(heading(page, 'Coats')).toBeVisible();
  await expect(button(page, 'Camel wool coat, Swap only, Size M')).toBeVisible();
  await expect(button(page, 'Save Camel wool coat')).toBeHidden();
  await expectGoodScreen(page);
  await button(page, 'Back').click();
  await page.getByLabel('Search clothes').last().fill('green velvet suit');
  await page.keyboard.press('Enter');
  await expect(heading(page, 'No items found yet')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Create an account').click();
  await expect(heading(page, 'Please confirm your age')).toBeVisible();
});
