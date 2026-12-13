'use client'

import Link from 'next/link'
import { IMNALogo } from './IMNALogo'

export function Footer() {
  return (
    <footer className="bg-cream pt-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:py-8 border-t border-brownDeep/10 shadow-[0_-1px_2px_0_rgb(68,10,9,0.05)] relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-0 md:py-0">
        <div className="text-center text-brownDeep">
          <div className="flex flex-row items-center justify-center gap-3 md:gap-6 text-xs md:text-base leading-tight md:leading-relaxed">
            <a
              href="mailto:hello@greenpointfacialist.com"
              className="hover:text-olive transition-colors duration-200"
            >
              hello@greenpointfacialist.com
            </a>
            <span className="hidden md:inline">|</span>
            <span className="hidden md:inline">Greenpoint, Brooklyn</span>
            <span aria-hidden="true" className="text-brownDeep/30 md:text-brownDeep">|</span>
            <Link
              href="https://instagram.com/greenpointfacialist"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram: @greenpointfacialist"
              className="hover:text-olive transition-colors duration-200 inline-flex items-center gap-2"
            >
              <svg
                className="w-5 h-5"
                fill="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M12.315 2c2.43 0 2.784.013 3.808.06 1.064.049 1.791.218 2.427.465a4.902 4.902 0 011.772 1.153 4.902 4.902 0 011.153 1.772c.247.636.416 1.363.465 2.427.048 1.067.06 1.407.06 4.123v.08c0 2.643-.012 2.987-.06 4.043-.049 1.064-.218 1.791-.465 2.427a4.902 4.902 0 01-1.153 1.772 4.902 4.902 0 01-1.772 1.153c-.636.247-1.363.416-2.427.465-1.067.048-1.407.06-4.123.06h-.08c-2.643 0-2.987-.012-4.043-.06-1.064-.049-1.791-.218-2.427-.465a4.902 4.902 0 01-1.772-1.153 4.902 4.902 0 01-1.153-1.772c-.247-.636-.416-1.363-.465-2.427-.047-1.024-.06-1.379-.06-3.808v-.63c0-2.43.013-2.784.06-3.808.049-1.064.218-1.791.465-2.427a4.902 4.902 0 011.153-1.772A4.902 4.902 0 015.45 2.525c.636-.247 1.363-.416 2.427-.465C8.901 2.013 9.256 2 11.685 2h.63zm-.081 1.802h-.468c-2.456 0-2.784.011-3.807.058-.975.045-1.504.207-1.857.344-.467.182-.8.398-1.15.748-.35.35-.566.683-.748 1.15-.137.353-.3.882-.344 1.857-.047 1.023-.058 1.351-.058 3.807v.468c0 2.456.011 2.784.058 3.807.045.975.207 1.504.344 1.857.182.467.399.8.748 1.15.35.35.683.566 1.15.748.353.137.882.3 1.857.344 1.054.048 1.37.058 4.041.058h.08c2.597 0 2.917-.01 3.96-.058.976-.045 1.505-.207 1.858-.344.467-.182.8-.398 1.15-.748.35-.35.566-.683.748-1.15.137-.353.3-.882.344-1.857.048-1.055.058-1.37.058-4.041v-.08c0-2.597-.01-2.917-.058-3.96-.045-.976-.207-1.505-.344-1.858a3.097 3.097 0 00-.748-1.15 3.098 3.098 0 00-1.15-.748c-.353-.137-.882-.3-1.857-.344-1.023-.047-1.351-.058-3.807-.058zM12 6.865a5.135 5.135 0 110 10.27 5.135 5.135 0 010-10.27zm0 1.802a3.333 3.333 0 100 6.666 3.333 3.333 0 000-6.666zm5.338-3.205a1.2 1.2 0 110 2.4 1.2 1.2 0 010-2.4z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="hidden md:inline">@greenpointfacialist</span>
            </Link>
          </div>
          {/* Mobile: Logo underneath Instagram */}
          <div className="md:hidden mt-2 flex justify-center">
            <a
              href="https://www.imightnotanswer.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:opacity-50 transition-opacity duration-200 opacity-30"
            >
              <IMNALogo variant="horizontal" className="w-28 h-7" />
            </a>
          </div>
        </div>
      </div>
      {/* Desktop: Bottom right logo - faint */}
      <a
        href="https://www.imightnotanswer.com"
        target="_blank"
        rel="noopener noreferrer"
        className="hidden md:block absolute bottom-2 right-4 hover:opacity-90 transition-opacity duration-1000 ease-in-out opacity-30"
      >
        <IMNALogo variant="grid" className="w-auto h-6" />
      </a>
    </footer>
  )
}

