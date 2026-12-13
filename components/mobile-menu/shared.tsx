'use client'

import Link from 'next/link'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export type NavLinkItem = { href: string; label: string; external?: boolean }

export type MobileMenuProps = {
  open: boolean
  onClose: () => void
  links: NavLinkItem[]
  isActive: (href: string) => boolean
  onBook: () => void
}

/** A nav link that opens external links in a new tab and closes the menu on tap. */
export function MenuLink({
  link,
  onClose,
  className,
  style,
  children,
}: {
  link: NavLinkItem
  onClose: () => void
  className?: string
  style?: CSSProperties
  children?: ReactNode
}) {
  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={className} style={style} onClick={onClose}>
        {children ?? link.label}
      </a>
    )
  }
  return (
    <Link href={link.href} className={className} style={style} onClick={onClose}>
      {children ?? link.label}
    </Link>
  )
}

/** While the menu is open: the page behind stays still, and Escape closes it. */
export function useMenuLock(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])
}

/** The close control, placed where the burger sits so the thumb finds it in the same spot. */
export function CloseButton({ onClose, className = '' }: { onClose: () => void; className?: string }) {
  return (
    <button
      onClick={onClose}
      aria-label="Close menu"
      className={`flex items-center gap-2 p-2 font-accent text-xs uppercase tracking-wide ${className}`}
    >
      <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" viewBox="0 0 24 24">
        <path d="M6 18L18 6M6 6l12 12" />
      </svg>
      Close
    </button>
  )
}

/** Small print at the foot of the menu: how to reach the studio. */
export function StudioFooter({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-col gap-1 font-body text-sm ${className}`}>
      <a href="mailto:hello@greenpointfacialist.com">hello@greenpointfacialist.com</a>
      <a href="https://instagram.com/greenpointfacialist" target="_blank" rel="noopener noreferrer">
        @greenpointfacialist
      </a>
      <span className="opacity-70">Greenpoint, Brooklyn</span>
    </div>
  )
}

/** Renders into <body>, so the full-screen menu is not trapped inside the sticky header. */
export function BodyPortal({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready ? createPortal(children, document.body) : null
}

/** A closed menu stays out of the tab order and away from screen readers. */
export const hiddenWhenClosed = (open: boolean) => (open ? {} : ({ inert: '', 'aria-hidden': true } as Record<string, unknown>))

/** The menu's big link list: each word rises from behind a mask. */
export function RisingLinks({
  open,
  onClose,
  links,
  isActive,
  baseDelay,
  textClass,
  activeClass,
}: {
  open: boolean
  onClose: () => void
  links: NavLinkItem[]
  isActive: (href: string) => boolean
  baseDelay: number
  textClass: string
  activeClass: string
}) {
  return (
    <ul className="flex flex-col gap-1">
      {links.map((link, i) => (
        <li key={link.href} className="overflow-hidden">
          <MenuLink
            link={link}
            onClose={onClose}
            className={`group flex items-baseline gap-3 py-1 ${isActive(link.href) ? activeClass : textClass}`}
            style={{
              transform: open ? 'translateY(0)' : 'translateY(110%)',
              transition: open
                ? `transform 0.95s cubic-bezier(0.16, 1, 0.3, 1) ${baseDelay + i * 0.07}s`
                : `transform 0.3s cubic-bezier(0.5, 0, 0.75, 0) ${(links.length - 1 - i) * 0.02}s`,
              display: 'flex',
            }}
          >
            <span className="w-6 shrink-0 font-accent text-[10px] tracking-[0.2em] opacity-60">
              {String(i + 1).padStart(2, '0')}
            </span>
            <span className="relative font-heading uppercase leading-[1.05] text-[clamp(1.7rem,8.6vw,3rem)]">
              {link.label}
              {link.external && <span className="ml-2 align-top font-accent text-xs">↗</span>}
              <span
                className={`absolute -bottom-0.5 left-0 h-[2px] bg-current transition-[width] duration-500 ease-out ${
                  isActive(link.href) ? 'w-full' : 'w-0 group-hover:w-full group-active:w-full'
                }`}
              />
            </span>
          </MenuLink>
        </li>
      ))}
    </ul>
  )
}
