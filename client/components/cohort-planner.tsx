'use client'

import { useMemo, useState } from 'react'

function findGroupSizes(total: number) {
  const groupCount = Math.ceil(total / 7)
  if (groupCount < 1 || total < groupCount * 6) return null
  const baseSize = Math.floor(total / groupCount)
  const largerGroups = total % groupCount
  return Array.from({ length: groupCount }, (_, index) => baseSize + (index < largerGroups ? 1 : 0))
}

function nearestValidTotal(total: number, direction: -1 | 1) {
  for (let offset = 1; offset <= 100; offset += 1) {
    const candidate = total + offset * direction
    if (candidate >= 6 && candidate <= 500 && findGroupSizes(candidate)) return candidate
  }
  return null
}

export function CohortPlanner() {
  const [participantInput, setParticipantInput] = useState('24')
  const total = Number(participantInput)
  const validTotal = Number.isInteger(total) && total >= 1 && total <= 500
  const groupSizes = useMemo(() => validTotal ? findGroupSizes(total) : null, [total, validTotal])
  const lowerTotal = validTotal && !groupSizes ? nearestValidTotal(total, -1) : null
  const upperTotal = validTotal && !groupSizes ? nearestValidTotal(total, 1) : null

  return <section className="cohort-planner" aria-labelledby="cohort-title">
    <div className="cohort-planner-copy"><p className="eyebrow">A PRACTICAL PLANNING TOOL</p><h2 id="cohort-title">Shape a peer<br /><span>learning cohort.</span></h2><p>The public Mind Nutrients description mentions groups of six to seven. Enter a headcount to see whether it can be evenly arranged within that range.</p></div>
    <div className="cohort-planner-workspace">
      <label className="cohort-input"><span>NUMBER OF PARTICIPANTS</span><input type="number" min="1" max="500" step="1" value={participantInput} onChange={(event) => setParticipantInput(event.target.value)} inputMode="numeric" /></label>
      {!validTotal && <p className="cohort-feedback" role="alert">Enter a whole number between 1 and 500.</p>}
      {validTotal && groupSizes && <div className="cohort-result" aria-live="polite"><span className="eyebrow">A BALANCED GROUPING</span><strong>{groupSizes.length}{' '}{groupSizes.length === 1 ? 'group' : 'groups'}</strong><p>Every group is between six and seven participants.</p><div className="cohort-groups">{groupSizes.map((size, index) => <span key={index}>Group {index + 1}<b>{size}</b></span>)}</div></div>}
      {validTotal && !groupSizes && <div className="cohort-result cohort-warning" role="status"><span className="eyebrow">NOT AN EXACT 6–7 PERSON SPLIT</span><strong>{total} participants</strong><p>With the group size described publicly, this total cannot be divided into groups of six or seven.</p>{(lowerTotal || upperTotal) && <p>Nearest valid totals: {lowerTotal ? `${lowerTotal} below` : ''}{lowerTotal && upperTotal ? ' · ' : ''}{upperTotal ? `${upperTotal} above` : ''}.</p>}</div>}
      <p className="cohort-disclaimer">Planning estimate only—not a booking, staffing recommendation, or confirmation that an InteractUp program is available.</p>
    </div>
  </section>
}
