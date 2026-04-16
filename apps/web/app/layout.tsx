import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.scss';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});

const siteUrl = 'https://shipcut.shipshit.dev';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'ShipCut — One Livestream In, Recap And Shorts Out',
  description:
    'ShipCut runs a transcript-first pipeline on your machine, scores the strongest moments, renders a tight long-form recap and vertical shorts, and hands you the publish bundle.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'ShipCut — One Livestream In, Recap And Shorts Out',
    description:
      'Transcript-first desktop pipeline. Long-form recap, vertical shorts, and publish bundle from one source.',
    url: siteUrl,
    siteName: 'ShipCut',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ShipCut — One Livestream In, Recap And Shorts Out',
    description:
      'Transcript-first desktop pipeline. Long-form recap, vertical shorts, and publish bundle from one source.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="bg-primary text-primary antialiased">{children}</body>
    </html>
  );
}
