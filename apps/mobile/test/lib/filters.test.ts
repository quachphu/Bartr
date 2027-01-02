import {
  chosenFilters,
  countWords,
  filtersFrom,
  findPlace,
  searchName,
  searchTitle,
} from '@/lib/filters';

test('a search travels in the address and comes back the same', () => {
  const filters = { words: 'wool & silk', types: ['Coat'] };
  const address = new URL(`https://app${findPlace(filters)}`);
  expect(address.pathname).toBe('/find');
  expect(filtersFrom(address.searchParams.get('filters') ?? undefined)).toEqual(filters);
});

test.each([undefined, '', 'not json', '[1]', 'null'])(
  'a broken address shows all items: %s',
  (text) => {
    expect(filtersFrom(text)).toEqual({});
  },
);

test.each([
  [{}, 'New on campus'],
  [{ types: ['Coat'] }, 'Coats'],
  [{ types: ['Knit'] }, 'Knits'],
  [{ types: ['Trousers'] }, 'Trousers'],
  [{ types: ['Dress'] }, 'Dresses'],
  [{ ways: ['gift'] as const }, 'Free items'],
  [{ ways: ['swap'] as const }, 'Items to swap'],
  [{ ways: ['sell'] as const }, 'Items to buy'],
  [{ ways: ['borrow'] as const }, 'Items to borrow'],
  [{ my_sizes: true }, 'In my sizes'],
  [{ types: ['Coat', 'Knit'] }, 'Items'],
])('the title of %j', (filters, title) => {
  expect(searchTitle(filters)).toBe(title);
});

test('the name of a saved search says everything that was chosen', () => {
  expect(searchName({ words: 'velvet suit' })).toBe('Velvet suit');
  expect(searchName({ types: ['Coat'], sizes: ['S', 'M'], ways: ['gift'] })).toBe(
    'Coats, size S or M, free',
  );
  expect(searchName({ words: 'coat', my_sizes: true, conditions: ['Like new'] })).toBe(
    'Coat, my sizes, like new',
  );
});

test('the number on the filter button counts answers, not the search words', () => {
  expect(chosenFilters({ words: 'coat', types: ['Coat'] })).toBe(0);
  expect(chosenFilters({ sizes: ['S', 'M'], my_sizes: true })).toBe(3);
});

test('the number of items', () => {
  expect([0, 1, 3, 100, 101].map(countWords)).toEqual([
    'No items',
    '1 item',
    '3 items',
    '100 items',
    'More than 100 items',
  ]);
});
