import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains' });

export const metadata: Metadata = {
  title: 'HireProof — FirstJob Firewall',
  description:
    'An agentic AI firewall that investigates a job or internship offer before a student pays or shares documents.',
  appleWebApp: { capable: true, title: 'HireProof', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F4F7FC',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`light ${inter.variable} ${jakarta.variable} ${mono.variable}`}>
      <body className="bg-[#F4F7FC] text-[#0F172A] antialiased selection:bg-sky-200/70 selection:text-slate-900">
        {children}
      </body>
    </html>
  );
}
