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

type Case = { id: string; number: string; can_answer: boolean };
const numberIn = (reference: string) => Number(reference.split('-')[1]);

test('a student reports an item, a message and a private image', async ({ page, backend }) => {
  const { student: priya } = await newMember(backend, 'Priya');
  const coat = await share(priya, { title: 'Camel wool coat' });
  const maya = await becomeMember(page, backend);

  await page.goto(`/items/${coat}`);
  await button(page, 'Options for Camel wool coat').click();
  await expect(page.getByRole('dialog', { name: 'Options for this item' })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Report this item').click();
  await expect(heading(page, 'What would you like to report?')).toBeVisible();
  await expect(button(page, 'Send report')).toBeDisabled();
  await page.getByRole('radio', { name: 'Item that is not allowed' }).click();
  await expectGoodScreen(page);
  await button(page, 'Send report').click();
  await expect(heading(page, 'Thank you. We received your report')).toBeVisible();
  await expectGoodScreen(page);

  // A photo is for our team only.
  await button(page, 'Add photos or view my report').click();
  await expect(heading(page, 'We are reviewing your report')).toBeVisible();
  const choosing = page.waitForEvent('filechooser');
  await button(page, 'Add a photo').click();
  await (await choosing).setFiles('assets/photos/camel-coat.jpg');
  await expect(page.getByRole('img', { name: 'Photo 1, from you' })).toBeVisible();
  await expectGoodScreen(page);

  // The item is gone from the lists of this student only.
  await page.goto('/home');
  await expect(heading(page, 'BARTR is new at your campus')).toBeVisible();

  const { id } = await call<{ id: string }>(maya, 'open_chat_v1', { p_item_id: coat });
  await page.goto(`/chats/${id}`);
  await button(page, 'Options for Priya').click();
  await button(page, 'Report a message').click();
  await page.getByRole('radio', { name: 'Private image of me or another person' }).click();
  await expect(heading(page, 'We are here to support you')).toBeVisible();
  await page.getByLabel('Where is the image?').fill('A photo in a chat');
  await page.getByLabel('How can we reach you?').fill('me@example.org');
  await expect(button(page, 'Send my request')).toBeDisabled();
  await page.getByRole('checkbox', { name: /^I believe in good faith/ }).click();
  await page.getByLabel('Your signature').fill('Maya Example');
  await expectGoodScreen(page);
  await button(page, 'Send my request').click();
  await expect(heading(page, 'Thank you for telling us')).toBeVisible();
  await expectGoodScreen(page);

  const cases = await call<Case[]>(maya, 'my_cases_v1', {});
  await backend.team('select app.decide($1, true, $2)', [
    numberIn(cases.at(-1)!.number),
    'Thank you. The item did not respect our guidelines.',
  ]);
  await page.goto('/notifications');
  await button(page, /^New: Our team has answered/).click();
  await expect(heading(page, 'Our review is complete')).toBeVisible();
  await expect(page.getByText('We took action')).toBeVisible();
  await expectGoodScreen(page);
  await page.goto('/cases');
  await expect(heading(page, 'My reports')).toBeVisible();
  await expectGoodScreen(page);
});

test('both students are heard when something is wrong', async ({ page, backend }) => {
  const maya = await becomeMember(page, backend);
  const { student: priya } = await newMember(backend, 'Priya');
  const coat = await share(priya, { title: 'Camel wool coat' });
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

  await page.goto(`/exchanges/${id}`);
  await button(page, 'Get help').click();
  await page.getByRole('radio', { name: 'I do not feel safe' }).click();
  await expect(page.getByText('Priya is not told about this report.')).toBeVisible();
  await expectGoodScreen(page);
  await page.getByRole('radio', { name: 'The item is damaged' }).click();
  await expect(button(page, 'Send to our team')).toBeDisabled();
  await page.getByLabel('Please tell us more').fill('The lining is torn.');
  await expectGoodScreen(page);
  await button(page, 'Send to our team').click();
  await expect(heading(page, 'We are reviewing your report')).toBeVisible();
  await expect(page.getByText('Priya can answer')).toBeVisible();
  await expectGoodScreen(page);

  // The same row opens the report that exists already.
  await page.goto(`/exchanges/${id}`);
  await button(page, 'Get help').click();
  await expect(heading(page, 'We are reviewing your report')).toBeVisible();

  const [asked] = await call<Case[]>(priya, 'my_cases_v1', {});
  expect(asked!.can_answer).toBe(true);
  await call(priya, 'answer_case_v1', {
    p_case_id: asked!.id,
    p_words: 'It was fine when we met.',
    p_agrees: false,
  });
  await page.reload();
  await expect(heading(page, 'Thank you. We have heard both sides')).toBeVisible();
  await expect(page.getByText('It was fine when we met.')).toBeVisible();
  await expectGoodScreen(page);

  // Now the other way around: Maya reads what Priya wrote, and answers.
  await call(priya, 'problem_v1', {
    p_key: crypto.randomUUID(),
    p_exchange_id: id,
    p_reason: 'no_show',
    p_words: '',
  });
  await page.goto('/notifications');
  await button(page, /^New: Priya reported a problem/).click();
  await expect(heading(page, 'Please tell us your view')).toBeVisible();
  await page.getByLabel('Your answer').fill('I waited at the other entrance.');
  await expectGoodScreen(page);
  await button(page, 'Send my answer').click();
  await expect(heading(page, 'Thank you. We have heard both sides')).toBeVisible();
  await expectGoodScreen(page);
});

test('help has answers, our team can be asked, and a paused account has a way back', async ({
  page,
  backend,
}) => {
  const maya = await becomeMember(page, backend);
  await share(maya, { title: 'Navy wool blazer', photo: 'navy-blazer' });
  await page.getByRole('tab', { name: 'Profile' }).click();
  await button(page, 'Help').click();
  await expect(heading(page, 'Help')).toBeVisible();
  await expectGoodScreen(page);
  await page.getByLabel('Search help').fill('late');
  await expect(button(page, 'How does a swap work?')).toBeHidden();
  await button(page, 'What if I am late?').click();
  await expect(heading(page, 'What if I am late?')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Yes').click();
  await expect(page.getByText('We are glad that this helped.')).toBeVisible();
  await button(page, 'Contact our team').click();
  await page.getByRole('radio', { name: 'A problem in the app' }).click();
  await page.getByLabel('Your message').fill('The photo is dark.');
  await expectGoodScreen(page);
  await button(page, 'Send').click();
  await expect(heading(page, 'Thank you. We received your message')).toBeVisible();
  await expectGoodScreen(page);
  await page.goto('/help/safety');
  await expect(heading(page, 'Safety')).toBeVisible();
  await expectGoodScreen(page);

  await backend.team('select app.pause_student($1, $2)', [
    'maya.wears',
    'You did not arrive at two meetups.',
  ]);
  await page.goto('/my-items');
  await button(page, /^Navy wool blazer/).click();
  await expect(page.getByText('We are reviewing this listing')).toBeVisible();
  await expectGoodScreen(page);
  await page.goto('/profile');
  await expect(page.getByText('Your account is paused')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Read why').click();
  await expect(page.getByText('You did not arrive at two meetups.')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Ask for a review').click();
  await page.getByLabel('What happened?').fill('My bus was late, and I wrote to the seller.');
  await expectGoodScreen(page);
  await button(page, 'Send').click();
  await expect(heading(page, 'Thank you. We will review it again')).toBeVisible();

  await backend.team('select app.resume_student($1)', ['maya.wears']);
  await page.goto('/settings/paused');
  await expect(heading(page, 'Your account is open')).toBeVisible();
  await expectGoodScreen(page);
});

test('a guest reports an item', async ({ page, backend }) => {
  const { student: priya } = await newMember(backend, 'Priya');
  const coat = await share(priya, { title: 'Camel wool coat' });
  await page.goto(`/items/${coat}`);
  await button(page, 'Options for Camel wool coat').click();
  await expect(button(page, 'Hide this item, You will not see it again')).toBeHidden();
  await button(page, 'Report this item').click();
  await page.getByRole('radio', { name: 'Copied or stolen item' }).click();
  await button(page, 'Send report').click();
  await expect(heading(page, 'Thank you. We received your report')).toBeVisible();
  await expect(button(page, 'Add photos or view my report')).toBeHidden();
  await expectGoodScreen(page);
});
