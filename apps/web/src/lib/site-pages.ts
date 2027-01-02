import { contactEmail } from '@bartr/content';

export { contactEmail };

/**
 * The pages that exist today. The menu and the footer show only these, so no link leads nowhere.
 * Add a line in the same pull request that adds the page. Order and groups come from Figma.
 */
type SitePage = {
  readonly href: `/${string}`;
  readonly label: string;
  readonly group: 'Company' | 'Product' | 'Support' | 'Legal';
  readonly inMenu?: true;
};

export const sitePages: readonly SitePage[] = [
  { href: '/about', label: 'About', group: 'Company', inMenu: true },
  { href: '/impact', label: 'Impact', group: 'Company' },
  { href: '/press', label: 'Press', group: 'Company', inMenu: true },
  { href: '/how-it-works', label: 'How it works', group: 'Product', inMenu: true },
  { href: '/safety', label: 'Safety', group: 'Product', inMenu: true },
  { href: '/campuses', label: 'Campuses', group: 'Product' },
  { href: '/early-access', label: 'Early access', group: 'Product' },
  { href: '/help', label: 'Help', group: 'Support', inMenu: true },
  { href: '/policies/guidelines', label: 'Community Guidelines', group: 'Support' },
  { href: '/accessibility', label: 'Accessibility', group: 'Support' },
  { href: '/policies/terms', label: 'Terms of Service', group: 'Legal' },
  { href: '/policies/privacy', label: 'Privacy Policy', group: 'Legal' },
  { href: '/policies', label: 'All policies', group: 'Legal' },
];

export const groups = ['Company', 'Product', 'Support', 'Legal'] as const;

/** Opens the visitor's own mail app. Until our forms are built, this is the way to reach us. */
export const writeTo = (subject: string) =>
  `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}`;

const formAddress =
  'https://docs.google.com/forms/d/e/1FAIpQLSeUEVvklz-Ri15QLXLD4F422iUp2Him00BXyz097AChjyerxQ/viewform';

export const earlyAccessForm = { page: formAddress, embedded: `${formAddress}?embedded=true` };
