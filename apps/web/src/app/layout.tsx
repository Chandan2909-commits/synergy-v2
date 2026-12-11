import type { Metadata } from 'next';
import '@/styles/globals.css';
import { FloatingIslandLayout } from '@/components/layout/FloatingIslandLayout';

export const metadata: Metadata = {
  title: 'Synergy — AI-Powered Marketing Operations Platform',
  description: 'Your Entire Marketing Team. One Intelligent Workspace. CrossTech Solutions.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Montserrat:wght@600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        className="antialiased"
        style={
          {
            '--font-sans': "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
            '--font-heading': "'Montserrat', -apple-system, BlinkMacSystemFont, sans-serif",
            '--font-mono': "'JetBrains Mono', monospace",
          } as React.CSSProperties
        }
      >
        <FloatingIslandLayout>{children}</FloatingIslandLayout>
      </body>
    </html>
  );
}

