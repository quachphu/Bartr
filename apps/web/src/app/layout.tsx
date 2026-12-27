import { toCssVariables } from '@bartr/design-tokens';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import './globals.css';

export const metadata: Metadata = {
  title: 'BARTR',
  description: 'Clothing exchange for college students.',
  // Remove this line when the real website is ready for search engines.
  robots: { index: false, follow: false },
};

const themeCss = `:root{${toCssVariables('light')}}@media (prefers-color-scheme:dark){:root{${toCssVariables('dark')}}}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
