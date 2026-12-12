import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'This InteractUp page is not available. Return to the homepage or browse current programs.',
}

export default function NotFound() {
  return <main className="content-page not-found-page">
    <section className="content-hero">
      <p className="eyebrow"><span className="status-dot" /> 404 / ROUTE NOT FOUND</p>
      <h1>This page<br />isn&apos;t here.</h1>
      <p className="content-description">The address may have changed, or the page may no longer be published.</p>
      <div className="not-found-actions">
        <Link className="button button-primary" href="/">Return home <span aria-hidden="true">↗</span></Link>
        <Link className="button button-dark" href="/initiatives">Browse initiatives <span aria-hidden="true">↗</span></Link>
      </div>
    </section>
  </main>
}
