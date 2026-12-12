import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { DM_Sans, Space_Grotesk } from 'next/font/google'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import './globals.css'

const fontBody = DM_Sans({ subsets: ['latin'], variable: '--font-body' })
const fontDisplay = Space_Grotesk({ subsets: ['latin'], variable: '--font-display' })

export const metadata: Metadata = {
  title: {
    default: 'InteractUp — Find your voice. Find your people.',
    template: '%s | InteractUp',
  },
  description: 'A free, supportive community for student builders to practise speaking, learn with peers, and find genuine connection.',
  applicationName: 'InteractUp',
  openGraph: {
    title: 'InteractUp — Find your voice. Find your people.',
    description: 'A free, supportive community for student builders to practise speaking, learn with peers, and find genuine connection.',
    type: 'website',
  },
  icons: { icon: '/icon.svg', apple: '/apple-icon.png' },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f4f7f3',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="bg-background" data-scroll-behavior="smooth">
      <body className={`${fontBody.variable} ${fontDisplay.variable} antialiased`}>
        <SiteHeader />
        {children}
        <SiteFooter />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
