import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://the-unfinished-self-lyart.vercel.app'),
  title: 'AMAN KR — Software Engineer · Java Backend & Systems',
  description:
    'Aman Kr’s software engineering portfolio featuring Java backend projects built with Spring Boot, Kafka, Redis, and MySQL.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'AMAN KR — Software Engineer · Java Backend & Systems',
    description:
      'Java backend development, distributed systems, and software engineered to make sense.',
    type: 'website',
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&family=Syne:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
