import { render, screen } from '@testing-library/react-native';

import SetupScreen from '@/app/index';

test('the app opens and shows its name as a heading', async () => {
  await render(<SetupScreen />);

  expect(screen.getByRole('header', { name: 'BARTR' })).toBeOnTheScreen();
});
