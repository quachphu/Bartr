import { render, screen, userEvent } from '@testing-library/react-native';

import figmaMap from '../../../../tools/design/figma-map.json';

import { TourPage } from '@/features/tour/tour-page';
import { tourPages, type TourOptions } from '@/features/tour/tour-pages';

const everything: TourOptions = {
  borrowing: true,
  prices: {
    purchase: { percent_hundredths: 1000, fixed_cents: 100 },
    loan: { percent_hundredths: 0, fixed_cents: 300 },
  },
};
const freeOnly: TourOptions = { borrowing: false, prices: null };

const show = (id: string, options: TourOptions, detail?: string) => {
  const go = jest.fn();
  return render(
    <TourPage
      id={id}
      detail={detail}
      options={options}
      onGo={go}
      onBack={jest.fn()}
      onFinish={jest.fn()}
      onLeave={jest.fn()}
    />,
  ).then(() => go);
};

/** In Figma a layer name. In the app, the name also says the words on the button. */
const spokenNames: Partial<Record<string, string>> = {
  N: 'Noor',
  E: 'Eli',
  Size: 'Size M Check this',
  'Camel wool coat': 'Camel wool coat $42.80',
};

const figmaScreens: Record<string, [id: string, detail?: string]> = {
  '0.02': ['ways'],
  '0.03': ['list'],
  '0.04': ['list-done'],
  '0.21': ['earn'],
  '0.05': ['buy'],
  '0.06': ['buy-done'],
  '0.07': ['swap'],
  '0.08': ['swap-done'],
  '0.09': ['borrow'],
  '0.10': ['borrow-done', '24 hours'],
  '0.18': ['borrow-done', '72 hours'],
  '0.11': ['give'],
  '0.12': ['give-done', 'Noor'],
  '0.13': ['meet'],
  '0.17': ['end'],
};

describe('with every switch on, the tour is the Figma tour', () => {
  test.each(Object.entries(figmaScreens))('screen %s has the same buttons', async (figma, page) => {
    const [id, detail] = page;
    await show(id, everything, detail);

    const inFigma = Object.keys(figmaMap[figma as keyof typeof figmaMap].buttons).map(
      (name) => spokenNames[name] ?? name,
    );
    const inApp = [...screen.queryAllByRole('button'), ...screen.queryAllByRole('radio')].map(
      (button) => String(button.props.accessibilityLabel ?? button.props['aria-label']),
    );
    expect(inApp.sort()).toEqual(inFigma.sort());
  });

  test('it has eight steps', () => {
    expect(new Set(tourPages(everything).map(({ step }) => step)).size).toBe(8);
  });
});

describe('without payments', () => {
  test.each(tourPages(freeOnly).map(({ id }) => id))(
    'page %s never speaks about money',
    async (id) => {
      await show(id, freeOnly, id === 'give-done' ? 'Eli' : undefined);

      expect(
        screen.queryByText(/\$|price|pay|refund|fee\b.*card|card hold|borrow|cash|earn|sell/i),
      ).toBeNull();
    },
  );

  test('the pages about buying, earning and borrowing are left out', () => {
    expect(tourPages(freeOnly).map(({ id }) => id)).toEqual([
      'ways',
      'list',
      'list-done',
      'swap',
      'swap-done',
      'give',
      'give-done',
      'meet',
      'question',
      'end',
    ]);
  });
});

test('every main button leads to the next page, so the tour has no dead end', async () => {
  for (const options of [everything, freeOnly]) {
    const pages = tourPages(options);
    for (const [index, { id }] of pages.entries()) {
      if (id === 'question' || id === 'end') continue;
      const go = await show(id, options);
      // The main button is the last one on the screen.
      const main = screen.getAllByRole('button').at(-1)!;
      await userEvent.press(main);
      expect(go.mock.calls[0]?.[0]).toBe(pages[index + 1]?.id);
      await screen.unmount();
    }
  }
});

test('every page of the tour has a step back', async () => {
  for (const { id } of tourPages(everything)) {
    await show(id, everything);
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
    await screen.unmount();
  }
});

test('the question explains both answers, and can be tried again', async () => {
  const go = await show('question', freeOnly);
  const user = userEvent.setup();
  expect(screen.getByRole('button', { name: 'Please choose an answer' })).toBeDisabled();

  await user.press(screen.getByRole('radio', { name: 'Scan the code and discuss it later' }));
  expect(screen.getByRole('alert')).toHaveTextContent(/There is a safer choice/);
  await user.press(screen.getByRole('button', { name: 'Try again' }));
  await user.press(screen.getByRole('radio', { name: 'Do not scan, and select “Get help”' }));
  expect(screen.getByText(/That is correct/)).toBeOnTheScreen();

  await user.press(screen.getByRole('button', { name: 'Finish the tour' }));
  expect(go).toHaveBeenCalledWith('end', undefined);
});
