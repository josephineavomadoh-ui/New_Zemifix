import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import '../index.css';
import { AuthProvider } from '@/src/lib/auth-context';
import { ApplicationFrame } from '@/src/components/layout/ApplicationFrame';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'ZemiFix CMMS - Enterprise Maintenance & Contractor Management',
  description: 'Enterprise Computerized Maintenance Management System with dual Facility and Contractor operating modes.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className={`${inter.className} min-h-screen bg-[#F8FAFC] text-slate-900 antialiased font-sans`}>
        <AuthProvider>
          <ApplicationFrame>{children}</ApplicationFrame>
        </AuthProvider>
      </body>
    </html>
  );
}
