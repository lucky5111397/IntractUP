import Link from 'next/link'

const explore = [
  ['About', '/about'], ['Initiatives', '/initiatives'], ['Opportunities', '/opportunities'],
  ['Events', '/events'], ['Colleges', '/colleges'], ['Partners', '/partners'],
  ['Community', '/community'], ['Speaker Booth', '/speaker-booth'],
]

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <div className="footer-brand">
          <Link className="wordmark wordmark-footer" href="/">
            <span className="wordmark-symbol" aria-hidden="true">i<span>u</span></span>
            <span>interact<span className="wordmark-up">up</span></span>
          </Link>
          <p>Find your voice.<br />Find your people.</p>
        </div>
        <div className="footer-links">
          <span className="eyebrow">EXPLORE</span>
          <div>{explore.map(([label, href]) => <Link href={href} key={href}>{label}</Link>)}</div>
        </div>
        <div className="footer-note">
          <span className="eyebrow">A GOOD PLACE TO BEGIN</span>
          <p>A free, supportive space to practise, learn, and connect—one conversation at a time.</p>
          <Link className="text-link" href="/contact">Find a way in <span aria-hidden="true">↗</span></Link>
        </div>
      </div>
      <div className="footer-bottom"><span>InteractUp · A community for student builders</span><a href="https://www.interactup.in/" target="_blank" rel="noreferrer">Visit the official site <span aria-hidden="true">↗</span></a></div>
    </footer>
  )
}
