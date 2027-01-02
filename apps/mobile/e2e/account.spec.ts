import {
  becomeMember,
  button,
  call,
  expect,
  expectGoodScreen,
  heading,
  newMember,
  share,
  test,
} from './practice';

test.use({ own: true });
test.setTimeout(90_000);

test('a student corrects, copies and deletes their own data', async ({ page, backend }) => {
  const maya = await becomeMember(page, backend);
  await newMember(backend, 'Noor');
  await call(maya, 'save_preferences_v1', { p_changes: { sizes: { tops: ['M'] } } });

  await page.goto('/profile');
  await button(page, 'Personal information').click();
  await expect(page.getByText('Maya Example')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, /^Full name/).click();
  await page.getByLabel('Legal last name').fill('Rivera');
  await expectGoodScreen(page);
  await button(page, 'Save changes').click();
  await expect(page.getByText('Maya Rivera')).toBeVisible();

  await button(page, /^Username/).click();
  await page.getByRole('textbox', { name: 'Username' }).fill('noor.wears');
  await button(page, 'Save changes').click();
  await expect(
    page.getByText('This username is not available. Please choose another one.'),
  ).toBeVisible();
  await expectGoodScreen(page);
  await page.getByRole('textbox', { name: 'Username' }).fill('maya.style');
  await button(page, 'Save changes').click();
  await expect(button(page, 'Username, @maya.style')).toBeVisible();

  await page.goto('/profile');
  await button(page, /^Privacy and safety/).click();
  await expect(button(page, 'Delete Account')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'What others see').click();
  await expect(button(page, 'Save')).toBeVisible();
  await page.goto('/settings/data');
  await expect(heading(page, 'Your data belongs to you')).toBeVisible();
  await expectGoodScreen(page);

  await button(page, /^View what we keep/).click();
  await expect(heading(page, 'What we keep and why')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Back').click();

  await button(page, /^Permissions and consents/).click();
  await expect(heading(page, 'What you agreed to')).toBeVisible();
  const news = page.getByRole('switch', { name: 'News about BARTR by email' });
  await expect(news).not.toBeChecked();
  await news.click();
  await expect(news).toBeChecked();
  await expectGoodScreen(page);
  expect(await call(maya, 'my_account_v1', {})).toMatchObject({ news: true });
  await button(page, 'Back').click();

  await button(page, /^Download a copy/).click();
  const download = page.waitForEvent('download');
  await button(page, 'Download my data').click();
  expect((await download).suggestedFilename()).toBe('bartr-my-data.json');
  await expect(page.getByText('Your file is ready')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Back').click();

  await button(page, /^Delete selected data/).click();
  await expect(button(page, 'Delete the selected data')).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Sizes and measurements' }).click();
  await expectGoodScreen(page);
  await button(page, 'Delete the selected data').click();
  await expect(heading(page, 'The selected data has been deleted')).toBeVisible();
  await expectGoodScreen(page);
  expect(await call(maya, 'preferences_v1', {})).toMatchObject({ sizes: {} });
  await button(page, 'Done').click();
  await expect(page).toHaveURL(/profile/);
});

test('a student deletes the account, after the open exchange', async ({ page, backend }) => {
  const { student: priya } = await newMember(backend, 'Priya');
  const coat = await share(priya, { title: 'Camel wool coat' });
  const maya = await becomeMember(page, backend);
  const blazer = await share(maya, { title: 'Navy wool blazer', photo: 'navy-blazer' });
  await call(maya, 'offer_swap_v1', {
    p_key: crypto.randomUUID(),
    p_item_id: coat,
    p_give: [blazer],
    p_message: '',
  });
  const { offers } = await call<{ offers: { id: string }[] }>(priya, 'my_exchanges_v1', {});
  const { exchange_id: id } = await call<{ exchange_id: string }>(priya, 'answer_offer_v1', {
    p_offer_id: offers[0]!.id,
    p_accept: true,
  });

  await page.goto('/settings/delete');
  await expect(heading(page, 'Please complete your exchanges first')).toBeVisible();
  await expectGoodScreen(page);
  await call(maya, 'cancel_exchange_v1', {
    p_exchange_id: id,
    p_reason: 'cannot_meet',
    p_message: '',
  });

  await page.goto('/settings/privacy');
  await button(page, 'Delete Account').click();
  await expect(button(page, 'Keep my account')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Continue to delete').click();
  await page.getByRole('checkbox', { name: 'I have privacy concerns' }).click();
  await expectGoodScreen(page);
  await button(page, 'Delete Account').click();
  await expect(page.getByRole('dialog', { name: 'Please confirm the deletion' })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Send code').click();
  await expect(heading(page, 'Please enter your code')).toBeVisible();

  const { email } = await call<{ email: string }>(maya, 'my_account_v1', {});
  const code = backend.codes.get(email)!;
  const wrong = code === '000000' ? '111111' : '000000';
  await page.getByRole('textbox').fill(wrong);
  await button(page, 'Delete my account').click();
  await expect(page.getByText('This code is not correct')).toBeVisible();
  await expectGoodScreen(page);
  await page.getByRole('textbox').fill(code);
  await button(page, 'Delete my account').click();
  await expect(heading(page, 'Your account has been deleted')).toBeVisible();
  await expectGoodScreen(page);

  // This phone is a guest again, and the items are gone for everybody.
  await button(page, 'Close').last().click();
  await expect(page).toHaveURL(/welcome/);
  expect(await page.evaluate(() => localStorage.getItem('sb-127-auth-token'))).toBeNull();
  const { error } = await maya.rpc('my_account_v1');
  expect(error?.message).toBe('not_joined');
  await call(priya, 'my_exchanges_v1', {});
});

test('a student logs out on all devices', async ({ page, backend }) => {
  await becomeMember(page, backend);
  await page.goto('/settings/privacy');
  await button(page, /^Log out on all devices/).click();
  await expect(page.getByRole('dialog', { name: 'Log out on all devices?' })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Log out everywhere').click();
  await expect(page).toHaveURL(/welcome/);
  await page.goto('/settings/privacy');
  await expect(page.getByText('This page belongs to your account')).toBeVisible();
  await expectGoodScreen(page);
});
