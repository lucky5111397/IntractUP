'use client'

import { useRef, useState } from 'react'

export function CommunityTools() {
  const [demoWins, setDemoWins] = useState(0)
  const demoWinsRef = useRef(0)
  const [demoMessage, setDemoMessage] = useState('This is a local simulation. Nothing is added to an InteractUp account or leaderboard.')
  const [activity, setActivity] = useState('')
  const [reflection, setReflection] = useState('')
  const [draft, setDraft] = useState('')
  const [copyMessage, setCopyMessage] = useState('')

  function simulateWin() {
    demoWinsRef.current += 1
    setDemoWins(demoWinsRef.current)
    setDemoMessage('Simulated win — one demo step added.')
  }

  function simulateLoss() {
    const savedWins = demoWinsRef.current
    setDemoMessage(`Simulated loss — saved demo progress remains at ${savedWins} ${savedWins === 1 ? 'step' : 'steps'}.`)
  }

  function generateDraft() {
    const cleanActivity = activity.trim()
    if (!cleanActivity) {
      setCopyMessage('Add what you practised before generating a draft.')
      return
    }
    const cleanReflection = reflection.trim()
    setDraft(`Today I practised ${cleanActivity}.${cleanReflection ? `\n\n${cleanReflection}` : ''}\n\nA small step, learned in public.`)
    setCopyMessage('Draft generated. Review it carefully before sharing.')
  }

  async function copyDraft() {
    if (!draft) return
    try {
      await navigator.clipboard.writeText(draft)
      setCopyMessage('Draft copied. It is not an official credential or endorsement.')
    } catch {
      setCopyMessage('Clipboard access is unavailable. Select the draft text and copy it manually.')
    }
  }

  return <section className="community-tools" aria-label="Community practice tools">
    <div className="community-tool-intro">
      <p className="eyebrow">TRY THE TOOLS</p>
      <h2>Practice, then<br /><span>make it yours.</span></h2>
      <p>These are local demonstrations inspired by public InteractUp features. They do not connect to member accounts, certificates, or a live leaderboard.</p>
    </div>
    <div className="community-tool-grid">
      <section className="tool-panel streak-panel" id="streak-simulator" aria-labelledby="streak-title">
        <div className="tool-panel-head"><span className="eyebrow">STREAK SIMULATOR · DEMO</span><span className="tool-count">{String(demoWins).padStart(2, '0')}</span></div>
        <h3 id="streak-title">Progress that pauses,<br />not disappears.</h3>
        <p>Try the public rule: a loss leaves saved progress intact; a new win adds another demo step.</p>
        <div className="demo-progress" aria-label={`${demoWins} simulated wins recorded`}><span style={{ width: `${Math.min(demoWins * 12.5, 100)}%` }} /></div>
        <p className="demo-status" role="status">{demoMessage}</p>
        <div className="tool-buttons"><button className="button button-dark" type="button" onClick={simulateWin}>Simulate a win <span aria-hidden="true">↗</span></button><button className="tool-quiet-button" type="button" onClick={simulateLoss}>Simulate a loss</button><button className="tool-quiet-button" type="button" onClick={() => { demoWinsRef.current = 0; setDemoWins(0); setDemoMessage('Demo reset. No account or official record was changed.') }}>Reset demo</button></div>
      </section>
      <section className="tool-panel formatter-panel" id="post-formatter" aria-labelledby="formatter-title">
        <div className="tool-panel-head"><span className="eyebrow">PERSONAL BRANDING DRAFT</span><span className="tool-count" aria-hidden="true">↗</span></div>
        <h3 id="formatter-title">Your work,<br />in your words.</h3>
        <p>Turn a learning moment into a post draft. Nothing is published automatically.</p>
        <label className="tool-field"><span>WHAT DID YOU PRACTISE?</span><input value={activity} onChange={(event) => setActivity(event.target.value)} maxLength={100} placeholder="e.g. a two-minute impromptu talk" /></label>
        <label className="tool-field"><span>ONE TAKEAWAY (OPTIONAL)</span><textarea value={reflection} onChange={(event) => setReflection(event.target.value)} maxLength={240} rows={3} placeholder="What changed in how you approached it?" /></label>
        <div className="tool-buttons"><button className="button button-primary" type="button" onClick={generateDraft}>Generate draft <span aria-hidden="true">↗</span></button>{draft && <button className="tool-quiet-button" type="button" onClick={copyDraft}>Copy draft</button>}</div>
        {draft && <textarea className="generated-draft" aria-label="Generated post draft" readOnly value={draft} rows={5} />}
        {copyMessage && <p className="demo-status" role="status">{copyMessage}</p>}
      </section>
    </div>
  </section>
}
