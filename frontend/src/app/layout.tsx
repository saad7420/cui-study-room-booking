import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import Nav from '@/components/nav';
import Footer from '@/components/footer';
import Providers from '@/components/providers';

export const metadata: Metadata = {
  title: { default: 'CUI Study Rooms', template: '%s · CUI Study Rooms' },
  description: 'Campus Resource Booking Service - book a study room at COMSATS University Islamabad.',
};

// Shared layout (Server Component): navigation bar + footer on every page.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <Providers>
          <Nav />
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
