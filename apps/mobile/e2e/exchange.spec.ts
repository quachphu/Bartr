import type { Page } from '@playwright/test';

import { photoFile } from './photo-file.mjs';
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

type Student = Awaited<ReturnType<typeof newMember>>['student'];
type Deal = { id: string; idea: { id: string } | null; plan: object | null };
const dealOf = async (student: Student) =>
  (await call<{ exchanges: Deal[] }>(student, 'my_exchanges_v1', {})).exchanges[0]!;

const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
async function suggest(student: Student, minutes: number, note = '') {
  const { id } = await dealOf(student);
  const { places } = await call<{ places: { id: string }[] }>(student, 'plan_choices_v1', {
    p_exchange_id: id,
  });
  await call(student, 'suggest_plan_v1', {
    p_exchange_id: id,
    p_place_id: places[0]!.id,
    p_starts_at: inMinutes(minutes),
    p_sign: 'I wear a red scarf',
    p_note: note,
  });
  return id;
}
async function agree(student: Student) {
  const { idea } = await dealOf(student);
  await call(student, 'agree_plan_v1', { p_plan_id: idea!.id });
}

async function planMeetup(page: Page, name: string) {
  await button(page, 'Plan the meetup').click();
  await expect(heading(page, 'Where would you like to meet?')).toBeVisible();
  await page.getByRole('radio', { name: 'Library entrance' }).click();
  await expectGoodScreen(page);
  await button(page, 'Continue').click();
  await page.getByRole('radio', { name: /^Tomorrow/ }).click();
  await expectGoodScreen(page);
  await button(page, 'Continue').last().click();
  await expect(heading(page, 'Which time suits you?')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Suggest another time').click();
  const sheet = page.getByRole('dialog', { name: 'Another time' });
  await sheet.getByLabel('Time', { exact: true }).fill('4:15');
  await button(page, 'Use this time').click();
  await expect(sheet.getByText(/with AM or PM/)).toBeVisible();
  await expectGoodScreen(page);
  await sheet.getByLabel('Time', { exact: true }).fill('4:15 PM');
  await button(page, 'Use this time').click();
  await expect(heading(page, 'Please review your plan')).toBeVisible();
  await expect(page.getByText('4:15 PM', { exact: true })).toBeVisible();
  await page.getByLabel(`How can ${name} recognize you? (optional)`).fill('I wear a green sweater');
  await expectGoodScreen(page);
  await button(page, `Send to ${name}`).click();
  await expect(heading(page, `Your plan is with ${name}`)).toBeVisible();
  await expectGoodScreen(page);
}

test('two students swap: offer, plan, photos, check and code', async ({ page, backend }) => {
  const { student: priya } = await newMember(backend, 'Priya');
  const maya = await becomeMember(page, backend);
  const coat = await share(priya, { title: 'Camel wool coat', size: 'S' });

  // Nothing to swap yet: the page helps, and it is not a dead end.
  await page.goto(`/items/${coat}`);
  await button(page, 'Swap for this item').click();
  await expect(heading(page, 'Please add an item to swap')).toBeVisible();
  await expectGoodScreen(page);

  const blazer = await share(maya, { title: 'Navy wool blazer', photo: 'navy-blazer' });
  await page.goto(`/items/${coat}`);
  await button(page, 'Swap for this item').click();
  await page.getByRole('checkbox', { name: 'Navy wool blazer' }).click();
  await expectGoodScreen(page);
  await button(page, 'Offer this item').click();
  await page.getByLabel('Message to Priya (optional)').fill('My blazer is like new.');
  await expectGoodScreen(page);
  await button(page, 'Send swap offer').click();
  await expect(heading(page, 'Your swap offer is with Priya')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'View my exchanges').click();
  await expect(button(page, 'Camel wool coat, Priya is deciding')).toBeVisible();
  await expectGoodScreen(page);

  const { offers } = await call<{ offers: { id: string }[] }>(priya, 'my_exchanges_v1', {});
  await call(priya, 'answer_offer_v1', { p_offer_id: offers[0]!.id, p_accept: true });
  await page.goto('/exchanges');
  await button(page, 'Plan the meetup with Priya, Camel wool coat').click();
  await expect(heading(page, 'Your swap is agreed')).toBeVisible();
  await expectGoodScreen(page);
  await planMeetup(page, 'Priya');
  await agree(priya);
  await page.reload();
  await expect(heading(page, /^Your meetup on/)).toBeVisible();
  await expectGoodScreen(page);

  // Priya would like to meet earlier. The old plan stays until Maya agrees.
  const id = await suggest(priya, 2, 'My class ends early today.');
  await page.reload();
  await expect(page.getByText('Your plan now')).toBeVisible();
  await expect(page.getByText('My class ends early today.')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Agree to this plan').click();
  await button(page, 'Go to the exchange').click();

  await expect(heading(page, /^Meet Priya/)).toBeVisible();
  await expect(page.getByText('I wear a red scarf')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'I will be late').click();
  await expect(page.getByRole('dialog', { name: 'How late will you be?' })).toBeVisible();
  await expectGoodScreen(page);
  await page.getByRole('radio', { name: '5 minutes', exact: true }).click();
  await button(page, 'Send the message').click();
  await expect(page.getByText('You said about 5 minutes')).toBeVisible();
  await button(page, 'I am here').click();
  await expect(heading(page, 'Priya has not arrived yet')).toBeVisible();
  await expect(button(page, 'The other student did not arrive')).toBeDisabled();
  await expectGoodScreen(page);
  await call(priya, 'arrive_v1', { p_exchange_id: id });
  await expect(heading(page, 'Priya has arrived')).toBeVisible();
  await expectGoodScreen(page);

  await button(page, 'Check both items').click();
  await expect(button(page, 'Confirm my photos')).toBeDisabled();
  await expectGoodScreen(page);
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    button(page, 'Take a photo of “Camel wool coat”').click(),
  ]);
  await chooser.setFiles('assets/photos/camel-coat.jpg');
  await expect(page.getByText('You receive. Photo is saved.')).toBeVisible();
  const body = await photoFile('navy-blazer');
  const sent = await priya.functions.invoke(`exchange-photos?exchange=${id}&item=${blazer}`, {
    body,
  });
  expect(sent.error).toBeNull();
  await expect(page.getByText('You give. Photo is saved.')).toBeVisible();
  await page.getByRole('checkbox', { name: 'The photos show the items as they are now' }).click();
  await button(page, 'Confirm my photos').click();
  await expect(button(page, 'Waiting for Priya')).toBeVisible();
  await expectGoodScreen(page);
  await call(priya, 'confirm_photos_v1', { p_exchange_id: id });
  await expect(heading(page, 'Both of you confirmed')).toBeVisible();
  await expectGoodScreen(page);

  await button(page, 'Continue to the final check').click();
  await page.getByRole('checkbox', { name: 'The label says size S' }).click();
  await expectGoodScreen(page);
  await button(page, 'Accept and complete').click();
  await expect(heading(page, 'Scan the code')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Enter the code by hand').click();

  await call(priya, 'check_v1', { p_exchange_id: id });
  const { code } = await call<{ code: string }>(priya, 'show_code_v1', { p_exchange_id: id });
  const wrong = code === '123456' ? '654321' : '123456';
  await page.getByRole('textbox').fill(wrong);
  await button(page, 'Confirm the code').click();
  await expect(page.getByText('This code is not right')).toBeVisible();
  await expectGoodScreen(page);
  await page.getByRole('textbox').fill(code);
  await button(page, 'Confirm the code').click();
  await expect(heading(page, 'Your swap is complete')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Swap record').click();
  await expect(page.getByText('Final check by both')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Camel wool coat, at the meetup' })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Back').click();
  await button(page, 'Go to my exchanges').click();
  await expect(button(page, /^Camel wool coat, Swapped on/)).toBeVisible();
  await expectGoodScreen(page);
});

test('the owner chooses who receives a free item and shows the code', async ({ page, backend }) => {
  const maya = await becomeMember(page, backend);
  const gift = { days: 3, meet_days: ['mon', 'tue'], note: '', places: [] as string[] };
  const places = await call<{ id: string }[]>(maya, 'campus_places_v1', {});
  gift.places = [places[0]!.id];
  const shoes = await share(maya, {
    title: 'Brown loafers',
    photo: 'brown-loafers',
    swap: null,
    gift,
  });
  const ask = async (name: string, message: string) => {
    const { student } = await newMember(backend, name);
    await call(student, 'request_gift_v1', {
      p_key: crypto.randomUUID(),
      p_item_id: shoes,
      p_message: message,
      p_days: ['tue'],
    });
    return student;
  };
  const noor = await ask('Noor', 'I start a job on campus and need smart shoes.');
  const sam = await ask('Sam', 'I like them very much.');

  await page.goto('/home');
  await page.getByRole('tab', { name: 'Exchanges, your answer is needed' }).click();
  await button(page, '2 students asked for “Brown loafers”, Please choose who receives it').click();
  await expect(heading(page, 'Two students asked')).toBeVisible();
  await page.getByRole('radio', { name: 'Noor' }).click();
  await expectGoodScreen(page);
  await button(page, 'Choose Noor').click();
  await expect(page.getByRole('dialog', { name: 'Would you like to choose Noor?' })).toBeVisible();
  await expect(page.getByText('Sam will receive a courteous message.')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Choose Noor').last().click();
  await expect(heading(page, 'You chose Noor')).toBeVisible();
  await expect(button(page, 'View my listing')).toBeVisible();
  await expectGoodScreen(page);
  const { offers } = await call<{ offers: object[] }>(sam, 'my_exchanges_v1', {});
  expect(offers).toEqual([]);

  // The listing is locked while it is promised.
  await page.goto(`/my-items/${shoes}`);
  await expect(page.getByText('This item is reserved for one student')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'View your exchange').click();

  const id = await suggest(noor, 30);
  await page.reload();
  await button(page, 'View the plan from Noor').click();
  await expect(heading(page, 'Noor suggests a meetup')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Agree to this plan').click();
  await button(page, 'Go to the exchange').click();
  await call(noor, 'arrive_v1', { p_exchange_id: id });
  await expect(page.getByText('Noor has arrived')).toBeVisible();
  await button(page, 'I am here').click();
  await button(page, 'Show my code').click();
  await expect(heading(page, 'Please let Noor scan this code')).toBeVisible();
  await expect(page.getByText('Noor is still checking the item')).toBeVisible();
  await expectGoodScreen(page);
  const numbers = await page.getByText(/^Or enter/).innerText();
  await call(noor, 'check_v1', { p_exchange_id: id });
  const answer = await call<{ result: string }>(noor, 'use_code_v1', {
    p_exchange_id: id,
    p_code: numbers.replace(/\D/g, ''),
  });
  expect(answer.result).toBe('done');
  await expect(heading(page, 'Noor has your item')).toBeVisible();
  await expectGoodScreen(page);
  await page.goto('/my-items');
  await page.getByRole('radio', { name: 'Finished' }).click();
  await expect(button(page, /^Brown loafers.*Given away on/)).toBeVisible();
  await expectGoodScreen(page);
});

test('saying no, cancelling and leaving are always possible', async ({ page, backend }) => {
  const maya = await becomeMember(page, backend);
  const blazer = await share(maya, { title: 'Navy wool blazer', photo: 'navy-blazer' });
  const { student: jordan } = await newMember(backend, 'Jordan');
  const jacket = await share(jordan, { title: 'Denim jacket', photo: 'denim-jacket' });
  const offer = () =>
    call(jordan, 'offer_swap_v1', {
      p_key: crypto.randomUUID(),
      p_item_id: blazer,
      p_give: [jacket],
      p_message: 'I can meet any afternoon.',
    });

  await offer();
  await page.goto('/notifications');
  await button(page, /Jordan would like to swap/).click();
  await expect(page.getByText('I can meet any afternoon.')).toBeVisible();
  await expect(page.getByText('47 hours left to answer')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Decline').click();
  await expect(
    page.getByRole('dialog', { name: 'Would you like to decline this offer?' }),
  ).toBeVisible();
  await expect(page.getByText(/Jordan will receive a courteous message/)).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Decline').last().click();
  await expect(heading(page, 'No exchanges yet')).toBeVisible();
  await expectGoodScreen(page);

  await offer();
  await page.goto('/exchanges');
  await button(page, /^Swap offer from Jordan/).click();
  await button(page, 'Accept').click();
  await expect(page.getByText('You accepted, and Jordan can see it now.')).toBeVisible();
  await button(page, 'Cancel this exchange').click();
  await expect(button(page, 'Cancel this exchange')).toBeDisabled();
  await page.getByRole('radio', { name: 'I cannot meet' }).click();
  await page.getByLabel('Message to Jordan (optional)').fill('I have a fever today.');
  await expectGoodScreen(page);
  await button(page, 'Cancel this exchange').click();
  await expect(heading(page, 'The swap was cancelled')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Make my item visible again').click();
  await expect(button(page, 'Make my item visible again')).toBeHidden();

  // The next meetup does not feel right. Jordan reads only that it ended.
  await offer();
  await page.goto('/exchanges');
  await button(page, /^Swap offer from Jordan/).click();
  await button(page, 'Accept').click();
  await expect(heading(page, 'Your swap is agreed')).toBeVisible();
  await suggest(jordan, 20);
  await agree(maya);
  await expect(heading(page, /^Meet Jordan in/)).toBeVisible();
  await button(page, 'I do not feel comfortable').click();
  await expect(page.getByRole('dialog', { name: 'Your safety comes first' })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Leave and end the exchange').click();
  await expect(heading(page, 'You have left this exchange')).toBeVisible();
  await expectGoodScreen(page);
  const { exchanges } = await call<{ exchanges: { end: object }[] }>(jordan, 'my_exchanges_v1', {});
  expect(exchanges[0]!.end).toEqual({ kind: 'ended', by_me: false, message: null });
});

test('the other student does not arrive, and the owner is not stuck', async ({ page, backend }) => {
  const maya = await becomeMember(page, backend);
  const shoes = await share(maya, {
    title: 'Brown loafers',
    photo: 'brown-loafers',
    swap: null,
    gift: { days: 3, meet_days: ['mon'], note: '', places: [] },
  });
  const { student: noor } = await newMember(backend, 'Noor');
  await call(noor, 'request_gift_v1', {
    p_key: crypto.randomUUID(),
    p_item_id: shoes,
    p_message: 'For my new job.',
    p_days: ['mon'],
  });
  const { offers } = await call<{ offers: { id: string }[] }>(maya, 'my_exchanges_v1', {});
  await call(maya, 'answer_offer_v1', { p_offer_id: offers[0]!.id, p_accept: true });
  const id = await suggest(noor, 2);
  await agree(maya);
  await page.goto(`/exchanges/${id}`);
  await button(page, 'I am here').click();
  await expect(button(page, 'The other student did not arrive')).toBeDisabled();

  // The waiting time passes, and Noor is not there.
  await backend.team(
    `update app.plans set starts_at = starts_at - interval '1 hour' where exchange_id = $1`,
    [id],
  );
  await backend.team(
    `update app.exchange_people set arrived_at = arrived_at - interval '1 hour' where exchange_id = $1`,
    [id],
  );
  await page.reload();
  await button(page, 'The other student did not arrive').click();
  await expect(heading(page, 'We are sorry. You did nothing wrong.')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'View my listing').click();
  await expect(page.getByText('This item is reserved for one student')).toBeVisible();
  await button(page, 'Back').last().click();
  await button(page, 'Suggest another day').click();
  await expect(heading(page, 'Where would you like to meet?')).toBeVisible();
});
