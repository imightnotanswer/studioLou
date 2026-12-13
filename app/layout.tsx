import type { Metadata } from 'next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import './globals.css'
import { Layout } from '@/components/Layout'
import { presicav, acmeGothic, figtree } from './fonts'
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, businessJsonLd } from '@/lib/siteMeta'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Greenpoint Facialist | Facial Studio in Greenpoint, Brooklyn',
  description: SITE_DESCRIPTION,
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_US',
  },
  twitter: { card: 'summary_large_image' },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://www.google.com" />
        <link rel="preconnect" href="https://maps.googleapis.com" />
        <link rel="dns-prefetch" href="https://www.google.com" />
        <link rel="dns-prefetch" href="https://maps.googleapis.com" />
        {/* Preconnect to Square for faster booking widget loading */}
        <link rel="preconnect" href="https://square.site" />
        <link rel="preconnect" href="https://app.squareup.com" />
        <link rel="dns-prefetch" href="https://square.site" />
        <link rel="dns-prefetch" href="https://app.squareup.com" />
      </head>
      <body
        className={`${presicav.variable} ${acmeGothic.variable} ${figtree.variable}`}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(businessJsonLd) }}
        />
        <Layout>
          {children}
        </Layout>
        <SpeedInsights />
      </body>
    </html>
  )
}

