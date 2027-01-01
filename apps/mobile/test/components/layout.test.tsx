import { render, screen, userEvent } from '@testing-library/react-native';
import { Text, useWindowDimensions } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { StepProgress } from '@/components/step-progress';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({ width: 402, height: 874, scale: 3, fontScale: 1 })),
}));

test('a screen has one heading, a way back, and its main button outside the scrolling part', async () => {
  const back = jest.fn();
  await render(
    <Screen title="Your sizes" onBack={back} footer={<Button label="Save" onPress={jest.fn()} />}>
      <Text>Content</Text>
    </Screen>,
  );

  await userEvent.press(screen.getByRole('button', { name: 'Back' }));

  expect(back).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('screen-footer')).toBeOnTheScreen();
});

test('with very large text the buttons scroll, so they never cover the content', async () => {
  jest
    .mocked(useWindowDimensions)
    .mockReturnValue({ width: 402, height: 874, scale: 3, fontScale: 2 });
  await render(
    <Screen footer={<Button label="Save" onPress={jest.fn()} />}>
      <Text>Content</Text>
    </Screen>,
  );

  expect(screen.queryByTestId('screen-footer')).toBeNull();
  expect(screen.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
});

test('progress is read as words', async () => {
  await render(<StepProgress step={2} of={7} />);

  expect(screen.getByText('Step 2 of 7')).toBeOnTheScreen();
});

test('a question can be answered or closed', async () => {
  const yes = jest.fn();
  const close = jest.fn();
  await render(
    <ConfirmDialog
      visible
      title="Would you like to log out?"
      text="You can come back at any time."
      confirm="Log out"
      cancel="Stay logged in"
      onConfirm={yes}
      onCancel={close}
    />,
  );
  await userEvent.press(screen.getByRole('button', { name: 'Stay logged in' }));
  expect(close).toHaveBeenCalledTimes(1);
  await userEvent.press(screen.getByRole('button', { name: 'Log out' }));
  expect(yes).toHaveBeenCalledTimes(1);
});
