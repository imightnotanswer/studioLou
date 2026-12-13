// One place for the facts search engines and link previews read about the studio.

export const SITE_URL = 'https://www.greenpointfacialist.com'
export const SITE_NAME = 'Greenpoint Facialist'
export const SITE_DESCRIPTION =
  'Intentional skincare treatments blending botanical care with clinical results. Located in Greenpoint, Brooklyn.'

export const BOOKING_URL = 'https://app.squareup.com/appointments/book/54nx9qz78e2p8w/LS3MZ80C6P0VA/start'
export const INSTAGRAM_URL = 'https://instagram.com/greenpointfacialist'
export const EMAIL = 'hello@greenpointfacialist.com'

/** Pages listed in the sitemap, most important first. */
export const PAGES = ['/', '/facials', '/packages', '/about', '/contact'] as const

/** schema.org description of the business, for Google's local results. */
export const businessJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'BeautySalon',
  '@id': `${SITE_URL}/#business`,
  name: SITE_NAME,
  description: SITE_DESCRIPTION,
  url: SITE_URL,
  image: `${SITE_URL}/opengraph-image`,
  email: EMAIL,
  address: {
    '@type': 'PostalAddress',
    streetAddress: '960 Manhattan Ave, 4th Floor',
    addressLocality: 'Brooklyn',
    addressRegion: 'NY',
    postalCode: '11222',
    addressCountry: 'US',
  },
  geo: { '@type': 'GeoCoordinates', latitude: 40.732062, longitude: -73.9542784 },
  areaServed: 'Greenpoint, Brooklyn',
  sameAs: [INSTAGRAM_URL],
  employee: {
    '@type': 'Person',
    name: 'Ashley Guttuso',
    jobTitle: 'New York State Licensed Aesthetician',
  },
  potentialAction: {
    '@type': 'ReserveAction',
    target: BOOKING_URL,
    name: 'Book a facial',
  },
}
