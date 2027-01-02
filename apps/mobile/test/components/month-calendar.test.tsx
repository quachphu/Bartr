import { fireEvent, render, screen } from '@testing-library/react-native';

import { MonthCalendar } from '@/components/month-calendar';

const days = { first: '2027-04-10', last: '2027-05-20', closed: ['2027-04-20'] };

test('a borrower presses only days that are free', async () => {
  const onPress = jest.fn();
  await render(<MonthCalendar {...days} onPress={onPress} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Friday, April 16' }));
  expect(onPress).toHaveBeenCalledWith('2027-04-16');
  expect(screen.getByLabelText('Tuesday, April 20, not available')).toBeDisabled();
  // Nothing is possible before the first and after the last month.
  expect(screen.queryByLabelText('Previous month')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Next month'));
  expect(screen.getByText('May 2027')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Next month')).toBeNull();
  expect(screen.getByRole('button', { name: 'Friday, May 21' })).toBeDisabled();
});

test('the chosen days say what they are', async () => {
  const range = { first: '2027-04-16', last: '2027-04-18' };
  await render(<MonthCalendar {...days} range={range} onPress={jest.fn()} />);
  expect(screen.getByLabelText('Friday, April 16, pickup')).toBeVisible();
  expect(screen.getByLabelText('Saturday, April 17, chosen')).toBeVisible();
  expect(screen.getByLabelText('Sunday, April 18, return')).toBeVisible();
});

test('a lender can open a blocked day again', async () => {
  const onPress = jest.fn();
  await render(<MonthCalendar {...days} canOpen onPress={onPress} />);
  const blocked = screen.getByRole('checkbox', { name: 'Tuesday, April 20, blocked' });
  expect(blocked).toBeChecked();
  await fireEvent.press(blocked);
  expect(onPress).toHaveBeenCalledWith('2027-04-20');
});
