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
  { href: '/early-access', label: 'Early access', group: 'Product' },
];

export const groups = ['Company', 'Product', 'Support', 'Legal'] as const;

export const contactEmail = 'contact@bartrinc.com';

const formAddress =
  'https://docs.google.com/forms/d/e/1FAIpQLSeUEVvklz-Ri15QLXLD4F422iUp2Him00BXyz097AChjyerxQ/viewform';

export const earlyAccessForm = { page: formAddress, embedded: `${formAddress}?embedded=true` };
