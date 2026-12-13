import localFont from 'next/font/local'
import { Figtree } from 'next/font/google'

// Heading fonts - local files
export const presicav = localFont({
  src: '../fonts/PresicavRg-Bold.ttf',
  variable: '--font-presicav',
  display: 'swap',
  fallback: ['sans-serif'],
})

export const acmeGothic = localFont({
  src: '../fonts/PresicavRg-Bold.ttf',
  variable: '--font-acme-gothic',
  display: 'swap',
  fallback: ['sans-serif'],
})

// Body and accent font: Figtree, self-hosted by Next (one variable-weight file, no render-blocking request)
export const figtree = Figtree({
  subsets: ['latin'],
  variable: '--font-figtree',
  display: 'swap',
})
