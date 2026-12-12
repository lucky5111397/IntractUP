'use client'

import Image from 'next/image'
import Link from 'next/link'
import { type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import GumballSurge from '@/components/originkit/ui/gumball-surge'

type DiscoveryItem = {
  slug: string
  title: string
  description: string
  category?: string
  tags?: string[]
  featured?: boolean
}

type HomeExperienceProps = {
  initiatives: DiscoveryItem[]
  opportunities: DiscoveryItem[]
  events: DiscoveryItem[]
}

const audiences = [
  { label: 'I’m a student', title: 'Your next chapter starts with a conversation.', copy: 'Find a place to practise speaking, learn from peers, and meet people who show up with curiosity.', href: '/initiatives', cta: 'Explore initiatives' },
  { label: 'I teach or mentor', title: 'Make learning feel like participation.', copy: 'Explore peer-led formats and experiential learning ideas for a more engaged student community.', href: '/colleges', cta: 'Explore for colleges' },
  { label: 'I represent an org', title: 'Put shared purpose into practice.', copy: 'Start a conversation about practical learning, youth confidence, and meaningful collaboration.', href: '/partners', cta: 'Explore partnerships' },
]

const focusToCategory: Record<string, string[]> = {
  speaking: ['Speaking'], connection: ['Wellbeing', 'Community'], learning: ['Learning'], building: ['Building'],
}

export function HomeExperience({ initiatives, opportunities, events }: HomeExperienceProps) {
  const [audience, setAudience] = useState(0)
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('All')
  const [activeType, setActiveType] = useState('All')
  const [profile, setProfile] = useState('Student')
  const [focus, setFocus] = useState('speaking')
  const [rhythm, setRhythm] = useState('Flexible')
  const [matched, setMatched] = useState(false)
  const heroBgRef = useRef<HTMLDivElement>(null)

  const forwardHeroPointer = (
    event: ReactPointerEvent<HTMLElement>,
    type: 'pointermove' | 'pointerdown' | 'pointerleave',
  ) => {
    const gumballRoot = heroBgRef.current?.firstElementChild
    if (!gumballRoot || gumballRoot.contains(event.target as Node)) return
    gumballRoot.dispatchEvent(
      new PointerEvent(type, {
        bubbles: false,
        clientX: event.clientX,
        clientY: event.clientY,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
      }),
    )
  }

  useEffect(() => {
    const el = heroBgRef.current
    const gumballRoot = el?.firstElementChild
    if (!el || !gumballRoot) return
    const timer = window.setTimeout(() => {
      const rect = el.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const clientX = rect.left + rect.width * 0.28
      const clientY = rect.top + rect.height * 0.48
      gumballRoot.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: false,
          clientX,
          clientY,
          pointerType: 'mouse',
        }),
      )
      gumballRoot.dispatchEvent(new PointerEvent('pointerleave', { bubbles: false }))
    }, 150)
    return () => window.clearTimeout(timer)
  }, [])

  const discovery = useMemo(() => {
    const groups = [
      initiatives.map((item) => ({ ...item, kind: 'Initiative', type: 'Initiatives', href: `/initiatives/${item.slug}` })),
      opportunities.map((item) => ({ ...item, kind: 'Opportunity', type: 'Opportunities', href: `/opportunities/${item.slug}` })),
      events.map((item) => ({ ...item, kind: 'Event', type: 'Events', href: `/events/${item.slug}` })),
    ]
    const featured = groups.map((group) => group.find((item) => item.featured)).filter((item): item is (typeof groups)[number][number] => Boolean(item))
    const featuredKeys = new Set(featured.map((item) => `${item.type}:${item.slug}`))
    return [...featured, ...groups.flat().filter((item) => !featuredKeys.has(`${item.type}:${item.slug}`))]
  }, [initiatives, opportunities, events])

  const categories = ['All', ...Array.from(new Set(discovery.map((item) => item.category).filter((value): value is string => Boolean(value))))]
  const results = discovery.filter((item) => {
    const matchesCategory = activeCategory === 'All' || item.category === activeCategory
    const matchesType = activeType === 'All' || item.type === activeType
    const text = `${item.title} ${item.description} ${item.tags?.join(' ') ?? ''} ${item.kind}`.toLowerCase()
    return matchesCategory && matchesType && text.includes(query.toLowerCase().trim())
  })
  const circleMatches = initiatives.filter((item) => focusToCategory[focus]?.includes(item.category ?? ''))
  const activeAudience = audiences[audience]

  return (
    <main>
      <section
        className="hero-band"
        onPointerMove={(event) => forwardHeroPointer(event, 'pointermove')}
        onPointerDown={(event) => forwardHeroPointer(event, 'pointerdown')}
        onPointerLeave={(event) => forwardHeroPointer(event, 'pointerleave')}
      >
        <div className="hero-bg" ref={heroBgRef} aria-hidden="true">
          <GumballSurge
            coverage={0}
            pointer={{ hover: true, reach: 6, strength: 8, ripple: true, focusPull: 3 }}
            advanced={{ wobble: 55 }}
          />
        </div>
        <div className="hero-scrim" aria-hidden="true" />
        <div className="hero-section">
          <div className="hero-copy">
            <p className="eyebrow hero-eyebrow"><span className="status-dot" /> A COMMUNITY FOR STUDENT BUILDERS</p>
            <h1>Make room<br />for your <span>voice.</span></h1>
            <div className="hero-bottomline">
              <p>Practise speaking. Learn with peers. Find your people. InteractUp is a free, supportive community for growing together.</p>
              <Link className="button button-primary" href="#circle-finder">Find your circle <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
          <div className="hero-art">
            <Image src="/interactup-community.png" alt="Editorial image of students in a peer workshop; not a documentary photo of InteractUp participants" fill priority sizes="(max-width: 800px) 100vw, 48vw" className="hero-photo" />
            <div className="hero-art-label"><span className="eyebrow">GOOD IDEAS TRAVEL</span><span className="hero-arrow" aria-hidden="true">↗</span></div>
            <span className="hero-art-index">01 — 04</span>
          </div>
          <div className="hero-rail"><span>START WHERE YOU ARE</span><span className="rail-line"/><span>GROW WITH OTHERS</span></div>
        </div>
      </section>

      <section className="audience-section" aria-labelledby="audience-heading">
        <div className="section-intro"><p className="eyebrow">A PLACE TO BEGIN</p><h2 id="audience-heading">What brings<br />you here?</h2></div>
        <div className="audience-content">
          <div className="audience-tabs" role="tablist" aria-label="Choose your perspective">
            {audiences.map((item, index) => <button key={item.label} role="tab" aria-selected={audience === index} className={audience === index ? 'audience-tab is-active' : 'audience-tab'} onClick={() => setAudience(index)}>{item.label}<span aria-hidden="true">↗</span></button>)}
          </div>
          <div className="audience-panel" role="tabpanel">
            <div><span className="eyebrow">A GOOD NEXT STEP</span><h3>{activeAudience.title}</h3><p>{activeAudience.copy}</p></div>
            <Link className="text-link" href={activeAudience.href}>{activeAudience.cta}<span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </section>

      <section className="manifesto-section">
        <div className="manifesto-top"><span className="eyebrow">THE INTERACTUP WAY</span><span className="manifesto-index">01 / 03</span></div>
        <p className="manifesto-line">Not a stage<br />to <span>perform.</span><br />A room to <span className="manifesto-accent">practise.</span></p>
        <div className="manifesto-note"><span className="manifesto-mark" aria-hidden="true">↘</span><p>Confidence grows by doing. Bring an unfinished thought, a question, or a skill you want to work on. There’s room to start small.</p></div>
      </section>

      <section className="discovery-section" id="explore" aria-labelledby="discovery-heading">
        <div className="section-heading-row"><div><p className="eyebrow">FIND YOUR NEXT STEP</p><h2 id="discovery-heading">Good things<br className="desktop-break"/> happen <span>in the mix.</span></h2></div><p className="section-side-note">Explore peer circles, learning formats, and ways to take part. Check official channels for current availability.</p></div>
        <div className="discovery-controls">
          <label className="search-field"><span className="sr-only">Search activities</span><span aria-hidden="true">⌕</span><input type="search" placeholder="Search by interest" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <div className="filter-list type-filter" aria-label="Filter by directory">{['All', 'Initiatives', 'Opportunities', 'Events'].map((type) => <button key={type} className={activeType === type ? 'filter-chip is-active' : 'filter-chip'} onClick={() => setActiveType(type)} aria-pressed={activeType === type}>{type}</button>)}</div>
          <div className="filter-list" aria-label="Filter by category">{categories.map((category) => <button key={category} className={activeCategory === category ? 'filter-chip is-active' : 'filter-chip'} onClick={() => setActiveCategory(category)} aria-pressed={activeCategory === category}>{category}</button>)}</div>
        </div>
        <div className="discovery-grid" aria-live="polite">
          {results.slice(0, 6).map((item, index) => <Link className={`discovery-card discovery-card-${index % 3}`} href={item.href} key={`${item.kind}-${item.slug}`}>
            <div className="card-topline"><span className="eyebrow">{item.kind}</span><span className="card-arrow" aria-hidden="true">↗</span></div>
            <div><span className="card-category">{item.category}</span><h3>{item.title}</h3><p>{item.description}</p></div>
            <span className="card-bottom">Explore this path <span aria-hidden="true">→</span></span>
          </Link>)}
          {results.length === 0 && <div className="empty-state"><span className="eyebrow">NO MATCHES YET</span><p>Try another search or clear the category filter.</p><button className="text-link" onClick={() => { setQuery(''); setActiveCategory('All'); setActiveType('All') }}>Clear filters <span aria-hidden="true">↗</span></button></div>}
        </div>
        <div className="archive-link"><span>MORE THAN ONE WAY IN</span><Link className="text-link" href="/opportunities">Browse all opportunities <span aria-hidden="true">↗</span></Link></div>
      </section>

      <section className="circle-section" id="circle-finder" aria-labelledby="circle-heading">
        <div className="circle-intro"><p className="eyebrow">A QUICK SELF-CHECK</p><h2 id="circle-heading">Find a circle<br />that fits <span>you.</span></h2><p>Tell us what you’re looking for. We’ll point you toward a relevant format—not a member match or a promise of availability.</p><div className="circle-asterisk" aria-hidden="true">✳</div></div>
        <form className="circle-form" onSubmit={(event) => { event.preventDefault(); setMatched(true) }}>
          <label><span>01 / YOUR STARTING POINT</span><select value={profile} onChange={(event) => setProfile(event.target.value)}><option>Student</option><option>MBA or finance learner</option><option>Early-stage founder</option><option>Creative practitioner</option><option>Educator or mentor</option></select></label>
          <label><span>02 / WHAT YOU WANT TO GROW</span><select value={focus} onChange={(event) => setFocus(event.target.value)}><option value="speaking">Speaking with confidence</option><option value="connection">Connection and wellbeing</option><option value="learning">Learning by sharing</option><option value="building">Building an early idea</option></select></label>
          <label><span>03 / YOUR PREFERRED RHYTHM</span><select value={rhythm} onChange={(event) => setRhythm(event.target.value)}><option>Flexible</option><option>Regular</option><option>Occasional</option></select></label>
          <button type="submit" className="button button-dark">Show me a starting point <span aria-hidden="true">↗</span></button>
          {matched && <div className="circle-result" role="status"><span className="eyebrow">A STARTING POINT FOR {profile.toUpperCase()} · {rhythm.toUpperCase()}</span><p>{circleMatches.length ? circleMatches.map((item) => item.title).join(' · ') : 'Explore the community formats and choose the one that feels right.'}</p><Link href="/initiatives">See initiative details <span aria-hidden="true">↗</span></Link></div>}
        </form>
      </section>

      <section className="speaker-band">
        <div className="speaker-band-copy"><span className="eyebrow">A LITTLE PRACTICE, RIGHT NOW</span><h2>Say it out loud.<br /><span>See what shifts.</span></h2><p>Try a 30-second impromptu prompt with live transcription where supported, or use the text fallback. No recording is saved by this site.</p><Link className="button button-lime" href="/speaker-booth">Enter the Speaker Booth <span aria-hidden="true">↗</span></Link></div>
        <div className="wave-art" aria-label="Illustration of a sound wave"><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/></div>
        <div className="speaker-band-foot"><span>00:30 / YOUR TURN</span><span>TRANSCRIPTION OPTIONAL</span></div>
      </section>

      <section className="collab-section"><div className="collab-copy"><p className="eyebrow">FOR THE PEOPLE WHO MAKE SPACE</p><h2>Bring learning<br />closer to <span>life.</span></h2><p>Explore experiential learning ideas for campuses, or start a conversation about a shared youth development project.</p></div><div className="collab-links"><Link href="/colleges"><span>01</span><strong>For colleges & educators</strong><span aria-hidden="true">↗</span></Link><Link href="/partners"><span>02</span><strong>For partners</strong><span aria-hidden="true">↗</span></Link><Link href="/community"><span>03</span><strong>For the community</strong><span aria-hidden="true">↗</span></Link></div></section>

      <section className="closing-section"><div><span className="eyebrow">YOU CAN START BEFORE YOU FEEL READY</span><h2>Come as you are.<br /><span>Leave a little louder.</span></h2></div><Link className="button button-dark" href="/contact">Find your way in <span aria-hidden="true">↗</span></Link></section>
    </main>
  )
}
