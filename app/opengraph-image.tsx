import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'

// The picture shown when someone shares the site (texts, Instagram DMs, email, Slack…).
// Built once at build time from the hero photo and the heading font.
export const alt = 'Greenpoint Facialist — facial studio in Greenpoint, Brooklyn'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image() {
  const [photo, heading] = await Promise.all([
    readFile(join(process.cwd(), 'app/assets/blackandwhite.jpg')),
    readFile(join(process.cwd(), 'fonts/PresicavRg-Bold.ttf')),
  ])
  const photoSrc = `data:image/jpeg;base64,${photo.toString('base64')}`

  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: '#f4ecd3' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photoSrc} alt="" width={660} height={630} style={{ width: 660, height: 630, objectFit: 'cover', objectPosition: '50% 32%' }} />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: 540,
            padding: '64px 56px',
            color: '#440a09',
          }}
        >
          <div style={{ display: 'flex', width: 48, height: 6, background: '#a1aa2e' }} />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontFamily: 'Presicav', fontSize: 50, lineHeight: 1.05, color: '#440a09' }}>GREENPOINT</div>
            <div style={{ fontFamily: 'Presicav', fontSize: 50, lineHeight: 1.05, color: '#9ab4c1' }}>FACIALIST</div>
            <div style={{ display: 'flex', marginTop: 26, fontSize: 18, letterSpacing: 4, color: '#a1aa2e' }}>FACIAL STUDIO</div>
          </div>
          <div style={{ display: 'flex', fontSize: 15, letterSpacing: 2, whiteSpace: 'nowrap', textTransform: 'uppercase', color: '#440a09' }}>
            960 Manhattan Ave · Brooklyn
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: 'Presicav', data: heading, weight: 700, style: 'normal' }] },
  )
}
