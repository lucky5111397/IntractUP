'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

type RecognitionResult = { 0: { transcript: string }; isFinal: boolean }
type RecognitionResultEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> }
type RecognitionErrorEvent = { error: string }
type SpeechRecognitionLike = {
  continuous: boolean
  interimResults: boolean
  lang: string
  onstart: (() => void) | null
  onresult: ((event: RecognitionResultEvent) => void) | null
  onerror: ((event: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike
type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor
  webkitSpeechRecognition?: SpeechRecognitionConstructor
}
type SpeechAnalysis = {
  wordCount: number
  fillerCount: number
  promptTerms: string[]
  matchedTerms: string[]
  paceWpm?: number
}

const prompts = [
  'What is one small thing that makes a community feel welcoming?',
  'Should every student learn how to tell a story?',
  'Describe a skill you learned from someone unexpected.',
  'What would you change about the way people meet each other?',
  'Is curiosity more useful than confidence? Make your case.',
]

const stopWords = new Set(['what', 'when', 'where', 'which', 'would', 'should', 'could', 'there', 'their', 'about', 'from', 'with', 'your', 'that', 'this', 'have', 'learn', 'make', 'does', 'more', 'than', 'into', 'small', 'thing', 'people', 'someone', 'unexpected'])

function analyzeTranscript(text: string, prompt: string, seconds?: number): SpeechAnalysis {
  const words = text.trim().match(/[a-z0-9']+/gi) ?? []
  const normalizedWords = words.map((word) => word.toLowerCase())
  const promptTerms = Array.from(new Set((prompt.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((word) => word.length > 3 && !stopWords.has(word))))
  const fillerCount = Array.from(text.matchAll(/\b(?:um+|uh+|erm+|like|actually|basically|you know)\b/gi)).length
  return {
    wordCount: words.length,
    fillerCount,
    promptTerms,
    matchedTerms: promptTerms.filter((word) => normalizedWords.includes(word)),
    ...(seconds && seconds > 0 ? { paceWpm: Math.round(words.length / (seconds / 60)) } : {}),
  }
}

function getSpeechConstructor() {
  const speechWindow = window as SpeechWindow
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
}

function stopRecognition(recognition: SpeechRecognitionLike | null) {
  try {
    recognition?.stop()
  } catch {
    return
  }
}

export function SpeakerBooth() {
  const [promptIndex, setPromptIndex] = useState(0)
  const [mode, setMode] = useState<'voice' | 'text'>('voice')
  const [remaining, setRemaining] = useState(30)
  const [running, setRunning] = useState(false)
  const [starting, setStarting] = useState(false)
  const [finished, setFinished] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [textDraft, setTextDraft] = useState('')
  const [analysis, setAnalysis] = useState<SpeechAnalysis | null>(null)
  const [error, setError] = useState('')
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const transcriptRef = useRef('')
  const elapsedRef = useRef(0)
  const activePromptRef = useRef(prompts[0])

  useEffect(() => () => {
    const activeRecognition = recognitionRef.current
    recognitionRef.current = null
    stopRecognition(activeRecognition)
  }, [])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      elapsedRef.current += 1
      const next = Math.max(30 - elapsedRef.current, 0)
      setRemaining(next)
      if (next === 0) {
        setRunning(false)
        stopRecognition(recognitionRef.current)
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [running])

  function startVoiceChallenge() {
    const SpeechRecognition = getSpeechConstructor()
    if (!SpeechRecognition) {
      setError('Live transcription is not supported in this browser. Switch to Text practice to analyze a draft locally.')
      setMode('text')
      return
    }

    transcriptRef.current = ''
    activePromptRef.current = prompts[promptIndex]
    elapsedRef.current = 0
    setRemaining(30)
    setTranscript('')
    setAnalysis(null)
    setFinished(false)
    setError('')
    setStarting(true)

    const recognition = new SpeechRecognition()
    recognition.lang = 'en-IN'
    recognition.continuous = true
    recognition.interimResults = false
    recognition.onstart = () => {
      setStarting(false)
      setRunning(true)
    }
    recognition.onresult = (event) => {
      let newText = ''
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        if (event.results[index].isFinal) newText += ` ${event.results[index][0].transcript}`
      }
      if (newText.trim()) {
        transcriptRef.current = `${transcriptRef.current} ${newText}`.trim()
        setTranscript(transcriptRef.current)
      }
    }
    recognition.onerror = (event) => {
      const messages: Record<string, string> = {
        'not-allowed': 'Microphone permission was denied. Allow microphone access in your browser or use Text practice.',
        'service-not-allowed': 'The browser speech service is unavailable. Use Text practice instead.',
        'audio-capture': 'No microphone was detected. Connect a microphone or use Text practice.',
        network: 'The browser speech service could not connect. Try again or use Text practice.',
        'no-speech': 'No speech was detected. Try again or enter a draft in Text practice.',
      }
      setError(messages[event.error] ?? `Speech recognition stopped (${event.error}). You can use Text practice instead.`)
      setStarting(false)
      setRunning(false)
      setFinished(false)
      recognitionRef.current = null
    }
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return
      recognitionRef.current = null
      setStarting(false)
      setRunning(false)
      const finalText = transcriptRef.current.trim()
      if (!finalText) {
        setError('No speech transcript was produced. Try again or use Text practice.')
        return
      }
      setTranscript(finalText)
      setAnalysis(analyzeTranscript(finalText, activePromptRef.current, elapsedRef.current))
      setFinished(true)
    }
    recognitionRef.current = recognition

    try {
      recognition.start()
    } catch {
      recognitionRef.current = null
      setStarting(false)
      setError('The microphone could not start. Check browser permission or use Text practice.')
    }
  }

  function stopVoiceChallenge() {
    setRunning(false)
    stopRecognition(recognitionRef.current)
  }

  function resetChallenge() {
    const recognition = recognitionRef.current
    recognitionRef.current = null
    stopRecognition(recognition)
    transcriptRef.current = ''
    elapsedRef.current = 0
    setRunning(false)
    setStarting(false)
    setFinished(false)
    setRemaining(30)
    setTranscript('')
    setTextDraft('')
    setAnalysis(null)
    setError('')
  }

  function analyzeTextDraft() {
    const cleanText = textDraft.trim()
    if (!cleanText) {
      setError('Enter a short draft before analyzing it.')
      return
    }
    transcriptRef.current = cleanText
    setTranscript(cleanText)
    setAnalysis(analyzeTranscript(cleanText, prompts[promptIndex]))
    setFinished(true)
    setError('')
  }

  function chooseMode(nextMode: 'voice' | 'text') {
    if (running || starting) resetChallenge()
    setMode(nextMode)
    setError('')
  }

  function nextPrompt() {
    resetChallenge()
    setPromptIndex((current) => (current + 1) % prompts.length)
  }

  return <main className="booth-page">
    <div className="booth-top"><Link className="text-link" href="/">← Back to InteractUp</Link><span className="eyebrow">A PRIVATE PRACTICE ROOM</span></div>
    <section className="booth-shell booth-shell-expanded">
      <div className="booth-heading"><span className="eyebrow"><span className="status-dot" /> SPEAKER BOOTH / PRACTICE</span><h1>Find your<br /><span>first word.</span></h1><p>Try one short prompt. Speak with live transcription where supported, or type a draft for local text analysis.</p>
        <div className="booth-prompt-picker"><label htmlFor="speaker-topic">Choose a prompt</label><select id="speaker-topic" value={promptIndex} onChange={(event) => { resetChallenge(); setPromptIndex(Number(event.target.value)) }}>{prompts.map((prompt, index) => <option key={prompt} value={index}>{prompt}</option>)}</select></div>
      </div>
      <div className="booth-card">
        <div className="booth-card-top"><span className="eyebrow">YOUR IMPROMPTU PROMPT</span><span className="booth-counter" aria-live="polite">{String(remaining).padStart(2, '0')}<small>SEC</small></span></div>
        <p className="booth-prompt">{prompts[promptIndex]}</p>
        <div className="booth-mode-tabs" role="tablist" aria-label="Practice mode">
          <button type="button" role="tab" aria-selected={mode === 'voice'} className={mode === 'voice' ? 'booth-mode-tab is-active' : 'booth-mode-tab'} onClick={() => chooseMode('voice')}>Live speech</button>
          <button type="button" role="tab" aria-selected={mode === 'text'} className={mode === 'text' ? 'booth-mode-tab is-active' : 'booth-mode-tab'} onClick={() => chooseMode('text')}>Text fallback</button>
        </div>
        <p className="booth-privacy">Live mode requests microphone permission. This site does not save recordings or send transcripts to InteractUp, but your browser&apos;s speech service may process audio under its own privacy terms. Use Text fallback if you prefer no microphone input.</p>
        {mode === 'voice' ? <div className="booth-voice-panel">
          <div className={running ? 'booth-meter is-running' : 'booth-meter'} aria-hidden="true">{Array.from({ length: 36 }, (_, index) => <span key={index} style={{ '--bar': `${12 + ((index * 13) % 7) * 7}px` } as React.CSSProperties} />)}</div>
          <div className="booth-controls"><button type="button" className="button button-lime" onClick={running ? stopVoiceChallenge : startVoiceChallenge} disabled={starting}>{starting ? 'Waiting for browser permission…' : running ? 'Stop and review' : finished ? 'Try this prompt again' : 'Start 30-second practice'} <span aria-hidden="true">↗</span></button><button className="booth-skip" type="button" onClick={nextPrompt}>New prompt <span aria-hidden="true">→</span></button></div>
          {running && <p className="booth-live-status" role="status">Listening. Speak clearly, then stop when you are ready.</p>}
          {transcript && <div className="booth-transcript"><span className="eyebrow">TRANSCRIPT</span><p aria-live="polite">{transcript}</p></div>}
        </div> : <div className="booth-text-panel">
          <label htmlFor="speech-draft">Practice transcript</label><textarea id="speech-draft" value={textDraft} onChange={(event) => setTextDraft(event.target.value)} maxLength={3000} rows={6} placeholder="Type or paste what you would say. The analysis runs in this browser." />
          <button className="button button-lime" type="button" onClick={analyzeTextDraft}>Analyze this draft <span aria-hidden="true">↗</span></button>
        </div>}
        {error && <p className="booth-error" role="alert">{error}</p>}
        {analysis && <section className="booth-analysis" aria-labelledby="analysis-heading">
          <div className="analysis-heading"><span className="eyebrow">LOCAL PRACTICE NOTES</span><h2 id="analysis-heading">Your words, measured.</h2></div>
          <div className="analysis-grid">
            <div><span>Words</span><strong>{analysis.wordCount}</strong></div>
            {analysis.paceWpm !== undefined && <div><span>Approx. pace</span><strong>{analysis.paceWpm}<small> WPM</small></strong></div>}
            <div><span>Filler terms</span><strong>{analysis.fillerCount}</strong></div>
            <div><span>Prompt words found</span><strong>{analysis.matchedTerms.length}<small> / {analysis.promptTerms.length}</small></strong></div>
          </div>
          <p>These are simple transcript-based counts, not an objective score of confidence, speaking quality, or topic understanding. Text-mode analysis cannot measure pace.</p>
          <button className="booth-skip" type="button" onClick={resetChallenge}>Clear this practice</button>
        </section>}
      </div>
    </section>
  </main>
}
