'use client'

import { BodyPortal, CloseButton, RisingLinks, StudioFooter, hiddenWhenClosed, useMenuLock, type MobileMenuProps } from './shared'

// Mobile menu: the site's colours sweep down as layers (pale blue, olive,
// then deep brown) and the links rise on the brown. Closing lifts the layers back up the way they
// came, brown first. Each layer is a wipe (clip-path), so a tap mid-way simply turns it around.
const OPEN_EASE = 'cubic-bezier(0.65, 0.05, 0.25, 1)'
const CLOSE_EASE = 'cubic-bezier(0.6, 0, 0.3, 1)'
const OPEN_S = 0.95
const CLOSE_S = 0.7
const STAGGER = 0.13
const LAYERS = ['bg-blueSoft', 'bg-olive', 'bg-brownDeep']

const wipe = (open: boolean, i: number, n: number) => ({
  clipPath: open ? 'inset(0 0 0% 0)' : 'inset(0 0 100% 0)',
  transition: open
    ? `clip-path ${OPEN_S}s ${OPEN_EASE} ${i * STAGGER}s`
    : `clip-path ${CLOSE_S}s ${CLOSE_EASE} ${0.12 + (n - 1 - i) * 0.09}s`,
  willChange: 'clip-path',
})

export default function LayersMenu({ open, onClose, links, isActive, onBook }: MobileMenuProps) {
  useMenuLock(open, onClose)
  const n = LAYERS.length
  const top = n - 1
  return (
    <BodyPortal>
      <div data-mobile-menu {...hiddenWhenClosed(open)} className="fixed inset-0 z-[100] md:hidden" style={{ pointerEvents: open ? 'auto' : 'none' }}>
        {LAYERS.slice(0, top).map((bg, i) => (
          <div key={bg} className={`absolute inset-0 ${bg}`} style={wipe(open, i, n)} />
        ))}

        {/* the last layer carries the menu itself, so nothing shows before the brown is there */}
        <div className={`absolute inset-0 flex flex-col px-4 text-cream ${LAYERS[top]}`} style={wipe(open, top, n)}>
          <div
            className="flex h-12 items-center justify-between"
            style={{ opacity: open ? 1 : 0, transition: `opacity 0.6s ease ${open ? top * STAGGER + 0.45 : 0}s` }}
          >
            <span className="font-accent text-xs uppercase tracking-[0.2em] text-olive">Menu</span>
            <CloseButton onClose={onClose} />
          </div>
          <nav className="mt-[8vh] flex-1">
            <RisingLinks
              open={open}
              onClose={onClose}
              links={links}
              isActive={isActive}
              baseDelay={top * STAGGER + 0.4}
              textClass="text-cream"
              activeClass="text-blueSoft"
            />
          </nav>
          <div
            className="flex items-end justify-between gap-4 pb-8"
            style={{
              opacity: open ? 1 : 0,
              transform: open ? 'translateY(0)' : 'translateY(12px)',
              transition: `opacity 0.7s ease ${open ? top * STAGGER + 0.75 : 0}s, transform 0.9s cubic-bezier(0.16, 1, 0.3, 1) ${open ? top * STAGGER + 0.75 : 0}s`,
            }}
          >
            <StudioFooter className="text-cream/80" />
            <button onClick={onBook} className="shrink-0 rounded-full bg-olive px-5 py-3 text-[13px] uppercase tracking-wide text-brownDeep">
              Book a facial
            </button>
          </div>
        </div>
      </div>
    </BodyPortal>
  )
}
