'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'

const links = [
  ['About', '/about'],
  ['Initiatives', '/initiatives'],
  ['Opportunities', '/opportunities'],
  ['Events', '/events'],
  ['Colleges', '/colleges'],
  ['Partners', '/partners'],
  ['Community', '/community'],
  ['Speaker Booth', '/speaker-booth'],
]

export function SiteHeader() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const isCurrent = (href: string) => pathname === href || (href !== '/' && pathname.startsWith(`${href}/`))

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="wordmark" href="/" aria-label="InteractUp home" aria-current={pathname === '/' ? 'page' : undefined} onClick={() => setOpen(false)}>
          <span className="wordmark-symbol" aria-hidden="true">i<span>u</span></span>
          <span>interact<span className="wordmark-up">up</span></span>
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          {links.map(([label, href]) => {
            const current = isCurrent(href)
            return <Link href={href} key={href} className={current ? 'is-current' : undefined} aria-current={current ? 'page' : undefined}>{label}</Link>
          })}
        </nav>
        <div className="header-actions">
          <Link className={pathname === '/contact' ? 'header-cta is-current' : 'header-cta'} href="/contact" aria-current={pathname === '/contact' ? 'page' : undefined}>Get involved <span aria-hidden="true">↗</span></Link>
          <button className="menu-toggle" aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? 'Close navigation' : 'Open navigation'} onClick={() => setOpen(!open)}>
            <span /><span />
          </button>
        </div>
      </div>
      {open && <nav className="mobile-nav" id="mobile-nav" aria-label="Mobile navigation">
        {links.map(([label, href]) => {
          const current = isCurrent(href)
          return <Link href={href} key={href} className={current ? 'is-current' : undefined} aria-current={current ? 'page' : undefined} onClick={() => setOpen(false)}>{label}<span aria-hidden="true">↗</span></Link>
        })}
        <Link className={pathname === '/contact' ? 'mobile-nav-cta is-current' : 'mobile-nav-cta'} href="/contact" aria-current={pathname === '/contact' ? 'page' : undefined} onClick={() => setOpen(false)}>Get involved</Link>
      </nav>}
    </header>
  )
}
