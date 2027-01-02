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

test('two students write to each other, also after a lost connection', async ({
  page,
  backend,
}) => {
  const { student: priya } = await newMember(backend, 'Priya');
  const coat = await share(priya, { title: 'Camel wool coat', size: 'S' });
  await becomeMember(page, backend);
  await page.goto('/exchanges');
  await page.getByRole('radio', { name: 'Messages' }).click();
  await expect(heading(page, 'No messages yet')).toBeVisible();
  await expectGoodScreen(page);

  await page.goto(`/items/${coat}`);
  await button(page, 'Message Priya').click();
  const field = page.getByRole('textbox', { name: 'Write a message' });
  await field.fill('Is the coat still available?');
  await expectGoodScreen(page);
  await button(page, 'Send').click();
  await expect(page.getByLabel('You: Is the coat still available?')).toBeVisible();
  await expect(field).toHaveValue('');

  const [chat] = await call<{ id: string; unread: number }[]>(priya, 'my_chats_v1', {});
  expect(chat!.unread).toBe(1);
  const say = (body: string) =>
    call(priya, 'send_message_v1', {
      p_key: crypto.randomUUID(),
      p_chat_id: chat!.id,
      p_body: body,
    });
  await say('Yes, it is. Would you like to see it?');
  // The chat asks every 4 seconds, so a busy computer needs more than the usual 5.
  await expect(
    page.getByLabel('The other student: Yes, it is. Would you like to see it?'),
  ).toBeVisible({ timeout: 12_000 });
  await expectGoodScreen(page);

  // Without internet the message waits on the screen and can be sent again. It arrives once.
  await page.route('**/rpc/**', (route) => route.abort());
  await field.fill('I can meet on Monday.');
  await button(page, 'Send').click();
  await expect(page.getByText('Not sent. Select to try again')).toBeVisible();
  await expect(page.getByText('You are offline')).toBeVisible();
  await expectGoodScreen(page);
  await page.unroute('**/rpc/**');
  await page.getByText('Not sent. Select to try again').click();
  await expect(page.getByText('Not sent. Select to try again')).toBeHidden();
  await expect(page.getByLabel('You: I can meet on Monday.')).toHaveCount(1);

  await button(page, 'Back').click();
  await expect(heading(page, 'Swap only')).toBeVisible();
  await say('Monday is fine.');
  await page.goto('/exchanges');
  await page.getByRole('radio', { name: 'Messages' }).click();
  await expect(button(page, 'New: Priya, Camel wool coat, Monday is fine.')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'New: Priya, Camel wool coat, Monday is fine.').click();
  await button(page, 'Options for Priya').click();
  await expect(page.getByRole('dialog', { name: 'Chat with Priya' })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Block Priya').click();
  await button(page, 'Block this student').click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto(`/chats/${chat!.id}`);
  await expect(page.getByText('This chat is closed')).toBeVisible();
  await expect(field).toBeHidden();
  await expectGoodScreen(page);
});

test('after an exchange both write a review, and it becomes visible', async ({ page, backend }) => {
  const maya = await becomeMember(page, backend);
  const { student: theo } = await newMember(backend, 'Theo');
  const places = await call<{ id: string }[]>(maya, 'campus_places_v1', {});
  const hoodie = await share(theo, {
    title: 'Green hoodie',
    photo: 'green-hoodie',
    swap: null,
    gift: { days: 3, meet_days: ['tue'], note: '', places: [places[0]!.id] },
  });

  await page.goto(`/items/${hoodie}`);
  await button(page, 'Request this item').click();
  await expect(button(page, 'Ask Theo')).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Tue' }).click();
  await expectGoodScreen(page);
  await button(page, 'Ask Theo').click();
  await expect(heading(page, 'Your request is with Theo')).toBeVisible();
  await expectGoodScreen(page);

  const { offers } = await call<{ offers: { id: string }[] }>(theo, 'my_exchanges_v1', {});
  const { exchange_id: id } = await call<{ exchange_id: string }>(theo, 'answer_offer_v1', {
    p_offer_id: offers[0]!.id,
    p_accept: true,
  });
  const exchange = { p_exchange_id: id };
  await call(maya, 'check_v1', exchange);
  const { code } = await call<{ code: string }>(theo, 'show_code_v1', exchange);
  await call(maya, 'use_code_v1', { ...exchange, p_code: code });

  await page.goto(`/exchanges/${id}`);
  await expect(heading(page, 'The item is yours')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Review Theo').click();
  await expect(button(page, 'Send my review')).toBeDisabled();
  await page.getByRole('radio', { name: '5 stars' }).click();
  await page.getByRole('checkbox', { name: 'Friendly' }).click();
  await page.getByLabel('Add a comment (optional)').fill('Warm, soft and clean.');
  await expectGoodScreen(page);
  await button(page, 'Send my review').click();
  await expect(heading(page, 'Thank you')).toBeVisible();
  await expectGoodScreen(page);

  await page.goto('/students/theo.wears');
  await expect(page.getByText('1 exchange', { exact: true })).toBeVisible();
  await expect(page.getByText('Warm, soft and clean.')).toBeHidden();
  await call(theo, 'review_v1', { ...exchange, p_stars: 5, p_tags: [], p_comment: '' });
  await page.reload();
  await expect(page.getByText('1 exchange, 5.0 stars from 1 review')).toBeVisible();
  await expect(page.getByText('Warm, soft and clean.')).toBeVisible();
  await expectGoodScreen(page);
});
