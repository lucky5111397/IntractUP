import Link from 'next/link'
import type { ReactNode } from 'react'

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`)/g)
  const nodes: ReactNode[] = []

  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index]
    if (!part) continue
    if (parts[index - 1] !== undefined && /^\*\*[^*]+\*\*$/.test(part)) {
      nodes.push(<strong key={index}>{part.slice(2, -2)}</strong>)
    } else if (/^`[^`]+`$/.test(part)) {
      nodes.push(<code key={index}>{part.slice(1, -1)}</code>)
    } else if (part.startsWith('[') && index + 2 < parts.length && parts[index + 1] && parts[index + 2]) {
      const label = parts[index + 1]
      const href = parts[index + 2]
      nodes.push(href.startsWith('/') ? <Link key={index} href={href}>{label}</Link> : <a key={index} href={href} target="_blank" rel="noopener noreferrer">{label}</a>)
      index += 2
    } else if (!/^\[([^\]]+)\]\(([^)]+)\)$/.test(part)) {
      nodes.push(part)
    }
  }
  return nodes
}

export function MarkdownContent({ markdown }: { markdown: string }) {
  const lines = markdown.trim().split(/\r?\n/)
  const elements: ReactNode[] = []
  let listItems: string[] | null = null

  function flushList() {
    if (!listItems) return
    elements.push(<ul key={`list-${elements.length}`}>{listItems.map((item, index) => <li key={index}>{renderInline(item)}</li>)}</ul>)
    listItems = null
  }

  lines.forEach((line, index) => {
    const trimmed = line.trim()
    if (!trimmed) {
      flushList()
      return
    }
    if (trimmed.startsWith('- ')) {
      if (!listItems) listItems = []
      listItems.push(trimmed.slice(2))
      return
    }
    flushList()
    if (trimmed.startsWith('### ')) {
      elements.push(<h3 key={index}>{renderInline(trimmed.slice(4))}</h3>)
    } else if (trimmed.startsWith('## ')) {
      elements.push(<h2 key={index}>{renderInline(trimmed.slice(3))}</h2>)
    } else if (trimmed.startsWith('# ')) {
      elements.push(<h1 key={index}>{renderInline(trimmed.slice(2))}</h1>)
    } else {
      elements.push(<p key={index}>{renderInline(trimmed)}</p>)
    }
  })
  flushList()

  return <div className="markdown-content">{elements}</div>
}
