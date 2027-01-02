import * as AgeRange from 'expo-age-range';

import { askStoreAge } from '@/lib/store-age';

jest.mock('expo-age-range', () => ({
  isEligibleForAgeFeaturesAsync: jest.fn(),
  requestAgeSignalsAccessAsync: jest.fn(),
  requestAgeRangeAsync: jest.fn(),
}));
const applies = jest.mocked(AgeRange.isEligibleForAgeFeaturesAsync);
const access = jest.mocked(AgeRange.requestAgeSignalsAccessAsync);
const range = jest.mocked(AgeRange.requestAgeRangeAsync);

beforeEach(() => {
  applies.mockReset().mockResolvedValue(null);
  access.mockReset().mockResolvedValue(null);
  range.mockReset();
});

test.each([
  [{ lowerBound: 18, upperBound: null }, 'adult'],
  [{ lowerBound: 16, upperBound: 17 }, 'under'],
  // Somebody below the only limit that we ask for.
  [{ lowerBound: null, upperBound: 18 }, 'under'],
  [{ lowerBound: null, upperBound: null }, 'unknown'],
])('the store answers %j', async (answer, result) => {
  range.mockResolvedValue(answer);
  await expect(askStoreAge()).resolves.toBe(result);
  expect(range).toHaveBeenCalledWith({ threshold1: 18 });
});

test('somebody who does not want to share the age can still answer our own question', async () => {
  access.mockResolvedValue('NOT_SHARED');
  await expect(askStoreAge()).resolves.toBe('unknown');
  expect(range).not.toHaveBeenCalled();
  access.mockResolvedValue(null);
  range.mockRejectedValue(new Error('ERR_AGE_RANGE_USER_DECLINED'));
  await expect(askStoreAge()).resolves.toBe('unknown');
});

test('Google can ask for a check first', async () => {
  access.mockResolvedValue('VERIFICATION_REQUIRED');
  await expect(askStoreAge()).resolves.toBe('verify');
});

test('nobody is asked where no such law applies', async () => {
  applies.mockResolvedValue(false);
  await expect(askStoreAge()).resolves.toBe('unknown');
  expect(range).not.toHaveBeenCalled();
});

test('a phone that cannot tell us if the law applies is asked', async () => {
  applies.mockRejectedValue(new Error('not available'));
  range.mockResolvedValue({ lowerBound: 13, upperBound: 15 });
  await expect(askStoreAge()).resolves.toBe('under');
});
