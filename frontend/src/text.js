// Analyse d'un brouillon : mots changés, informations à compléter, dépassement.
// Les longueurs sont en points de code, comme len() côté Python.

export const length = (text) => [...text].length

const HOLE = /\[[^\]\n]{2,80}\]/g

export const holes = (text) => [...new Set(text.match(HOLE) ?? [])]

export const fill = (text, hole, value) => text.split(hole).join(value.trim() || hole)

const words = (text) => text.match(/\s+|[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? []

// Plus longue sous-suite commune de mots. Renvoie, pour chaque morceau de
// `next`, s'il est nouveau par rapport à `previous`.
export function changes(previous, next) {
  const a = words(previous).filter((w) => w.trim())
  const all = words(next)
  const b = all.filter((w) => w.trim())
  const width = b.length + 1
  const table = new Uint16Array((a.length + 1) * width)
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      table[i * width + j] =
        a[i] === b[j]
          ? table[(i + 1) * width + j + 1] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + j + 1])
  const kept = new Set()
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) {
      kept.add(j)
      i++
      j++
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) i++
    else j++
  }
  let index = 0
  const marked = all.map((text) => ({ text, isNew: text.trim() ? !kept.has(index++) : null }))
  // Un espace entre deux mots nouveaux appartient au passage changé.
  marked.forEach((part, i) => {
    if (part.isNew === null) part.isNew = !!(marked[i - 1]?.isNew && marked[i + 1]?.isNew)
  })
  return { parts: marked, ratio: b.length ? 1 - kept.size / b.length : 0 }
}

// Découpe le texte en segments homogènes, prêts à afficher.
export function segments(text, { max, previous } = {}) {
  const chars = [...text]
  const isNew = new Array(chars.length).fill(false)
  const hole = new Array(chars.length).fill(null)
  let ratio = 0
  if (previous) {
    const diff = changes(previous, text)
    ratio = diff.ratio
    let at = 0
    for (const part of diff.parts) for (const _ of part.text) isNew[at++] = part.isNew
  }
  for (const match of text.matchAll(HOLE)) {
    const start = length(text.slice(0, match.index))
    hole.fill({ text: match[0], start }, start, start + length(match[0]))
  }
  const out = []
  chars.forEach((char, i) => {
    const over = max ? i >= max : false
    const last = out.at(-1)
    if (last && last.hole === (hole[i]?.text ?? null) && last.holeStart === hole[i]?.start && (hole[i] || (last.isNew === isNew[i] && last.over === over)))
      last.text += char
    else out.push({ text: char, isNew: isNew[i], over, hole: hole[i]?.text ?? null, holeStart: hole[i]?.start })
  })
  return { parts: out, ratio }
}
