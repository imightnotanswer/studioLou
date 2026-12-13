'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect, useRef, useCallback } from 'react'
import { Button } from '@/components/Button'
import { openSquareBooking } from '@/components/SquareBookingWidget'
import { SQUARE_GIFT_CARDS_URL } from '@/lib/siteLinks'
import MobileMenu from '@/components/mobile-menu/LayersMenu'

export function Header() {
  const pathname = usePathname()
  const [scrolled, setScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const isHomepage = pathname === '/'
  const mobileMenuRef = useRef<HTMLDivElement>(null)
  const closeMobileMenu = useCallback(() => setIsMobileMenuOpen(false), [])

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20)
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Close mobile menu when route changes
  useEffect(() => {
    setIsMobileMenuOpen(false)
  }, [pathname])

  // Close mobile menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element
      if (target.closest?.('[data-mobile-menu]')) return // the menu itself, drawn outside the header
      if (isMobileMenuOpen && mobileMenuRef.current && !mobileMenuRef.current.contains(target)) {
        setIsMobileMenuOpen(false)
      }
    }

    if (isMobileMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isMobileMenuOpen])

  const navLinks: { href: string; label: string; external?: boolean }[] = [
    { href: '/', label: 'HOME' },
    { href: '/facials', label: 'FACIALS' },
    { href: '/packages', label: 'PACKAGES' },
    { href: '/about', label: 'ABOUT' },
    { href: '/contact', label: 'CONTACT' },
    { href: SQUARE_GIFT_CARDS_URL, label: 'GIFT CARDS', external: true },
  ]

  const isActive = (href: string) => {
    if (href.startsWith('http')) return false
    if (href === '/') return pathname === '/'
    return pathname === href
  }

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${isHomepage && !scrolled
        ? 'bg-transparent'
        : 'bg-cream shadow-sm'
        }`}
    >
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="relative flex items-center justify-between h-12 md:h-20">
          <div className="flex-1 flex items-center justify-start">
            <Button
              onClick={openSquareBooking}
              className="px-3 py-1 text-xs md:px-5 md:py-1.5 md:text-sm bg-brownDeep/90 hover:bg-brownDeep"
            >
              Book
            </Button>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex gap-4 lg:gap-7 absolute left-1/2 -translate-x-1/2">
            {navLinks.map((link) => {
              const className = `text-sm lg:text-base font-accent uppercase tracking-wide transition-colors duration-200 whitespace-nowrap ${isActive(link.href)
                ? 'text-olive border-b-2 border-olive'
                : 'text-brownDeep hover:text-olive'
                }`

              if (link.external) {
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={className}
                  >
                    {link.label}
                  </a>
                )
              }

              return (
                <Link key={link.href} href={link.href} className={className}>
                  {link.label}
                </Link>
              )
            })}
          </div>

          {/* Mobile Navigation */}
          <div ref={mobileMenuRef} className="md:hidden flex flex-1 justify-end items-center">
            {/* Hamburger Button */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="flex items-center gap-2 p-2 text-brownDeep hover:text-olive transition-all duration-300"
              aria-label="Toggle mobile menu"
            >
              <svg
                className={`w-6 h-6 transition-transform duration-300 ${isMobileMenuOpen ? 'rotate-90' : 'rotate-0'}`}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                {isMobileMenuOpen ? (
                  // X icon when menu is open
                  <path d="M6 18L18 6M6 6l12 12" />
                ) : (
                  // Hamburger icon when menu is closed
                  <path d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
              <span className="text-xs font-accent uppercase tracking-wide">MENU</span>
            </button>

            <MobileMenu
              open={isMobileMenuOpen}
              onClose={closeMobileMenu}
              links={navLinks}
              isActive={isActive}
              onBook={() => {
                closeMobileMenu()
                openSquareBooking()
              }}
            />
          </div>
        </div>
      </nav>
    </header>
  )
}
