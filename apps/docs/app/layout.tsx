import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { getPageMap } from 'nextra/page-map';
import { Layout } from 'nextra-theme-docs';
import 'nextra-theme-docs/style.css';
import './globals.scss';

import themeConfig from '../theme.config';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'ShipCut Docs',
    template: '%s | ShipCut Docs',
  },
  description: 'Documentation for ShipCut, the desktop-first AI video repurposing pipeline.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const pageMap = await getPageMap();

  return (
    <html
      lang="en"
      className={inter.variable}
      style={{ fontFamily: 'var(--font-inter), -apple-system, BlinkMacSystemFont, sans-serif' }}
      suppressHydrationWarning
    >
      <body>
        <Layout {...themeConfig} pageMap={pageMap}>
          {children}
        </Layout>
      </body>
    </html>
  );
}
