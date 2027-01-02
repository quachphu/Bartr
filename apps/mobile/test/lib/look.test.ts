import { lookOf } from '@/lib/look';

test('without a choice, BARTR follows the phone', () => {
  expect(lookOf(null)).toEqual({ colors: 'phone', stillScreens: false });
  expect(lookOf('not json')).toEqual({ colors: 'phone', stillScreens: false });
  expect(lookOf('{"colors":"purple","stillScreens":"yes"}')).toEqual({
    colors: 'phone',
    stillScreens: false,
  });
});

test('a choice is read again after the app was closed', () => {
  expect(lookOf('{"colors":"dark","stillScreens":true}')).toEqual({
    colors: 'dark',
    stillScreens: true,
  });
});
