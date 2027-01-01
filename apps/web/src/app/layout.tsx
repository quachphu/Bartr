import { toCssTextClasses, toCssVariables } from '@bartr/design-tokens';
import type { Metadata } from 'next';
import { Hanken_Grotesk, Libre_Caslon_Display, Libre_Caslon_Text } from 'next/font/google';
import type { ReactNode } from 'react';

import { SiteBar } from '@/components/site-bar';
import { SiteFooter } from '@/components/site-footer';

import './globals.css';

// Next.js downloads the fonts while building and serves them from our own address.
const display = Libre_Caslon_Display({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-libre-caslon-display',
});
const title = Libre_Caslon_Text({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-libre-caslon-text',
});
const reading = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-hanken-grotesk' });

export const metadata: Metadata = {
  title: 'BARTR',
  description: 'Clothing exchange for college students.',
  // Remove this line when the real website is ready for search engines.
  robots: { index: false, follow: false },
};

const themeCss =
  `:root{${toCssVariables('light')}}` +
  `@media (prefers-color-scheme:dark){:root{${toCssVariables('dark')}}}` +
  toCssTextClasses();

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${title.variable} ${reading.variable}`}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body className="text-body">
        <a href="#content" className="text-label skip-link">
          Skip to the content
        </a>
        <SiteBar />
        <main id="content">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
