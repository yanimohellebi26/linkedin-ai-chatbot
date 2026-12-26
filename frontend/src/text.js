// Analyse d'un brouillon : mots changés, informations à compléter, dépassement.
// Les longueurs sont en points de code, comme len() côté Python.

// Au-delà de cette part de mots nouveaux, surligner les changements n'aide plus.
export const REWRITTEN = 0.75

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
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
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

// Chiffres et noms du brouillon absents de la demande : le modèle a pu les
// inventer. Simple repérage de mots, pas une vérification des faits.
const plain = (word) => word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const wordSet = (text) => new Set((text.match(/[\p{L}\p{N}]+/gu) ?? []).map(plain))
const COMMON = new Set(['linkedin', 'monsieur', 'madame', 'cv', 'ok'])
const CANDIDATE = /\p{N}+|\p{Lu}[\p{L}\p{N}]+/gu

export function unknowns(text, source) {
  const known = wordSet(source)
  // Les espaces réservés et les mots-dièse ne sont pas des affirmations.
  const masked = text
    .replace(HOLE, (m) => ' '.repeat(m.length))
    .replace(/#[\p{L}\p{N}_]+/gu, (m) => ' '.repeat(m.length))
  const found = []
  for (const { 0: word, index } of masked.matchAll(CANDIDATE)) {
    if (known.has(plain(word)) || COMMON.has(plain(word))) continue
    const before = masked.slice(0, index)
    if (/[\p{L}\p{N}]$/u.test(before)) continue
    // « 14 h » devenu « 14:00 » : les minutes ne sont pas un fait ajouté.
    if (word === '00' && /\p{N}[:.h]$/u.test(before)) continue
    // Une majuscule en début de phrase ou de ligne ne dit rien.
    if (!/\p{N}/u.test(word) && /(^|[.!?…:;«»"“”*•()—–-]|\n)[^\S\n]*$/u.test(before)) continue
    const last = found.at(-1)
    if (last && /^[ '’.,:-]$/.test(masked.slice(last.end, index))) last.end = index + word.length
    else found.push({ start: index, end: index + word.length })
  }
  return found.map(({ start, end }) => ({ text: text.slice(start, end), start, end }))
}

// Découpe le texte en segments homogènes, prêts à afficher.
export function segments(text, { max, previous, checks = [] } = {}) {
  const chars = [...text]
  const isNew = new Array(chars.length).fill(false)
  const hole = new Array(chars.length).fill(null)
  const check = new Array(chars.length).fill(false)
  let ratio = 0
  if (previous) {
    const diff = changes(previous, text)
    ratio = diff.ratio
    let at = 0
    for (const part of diff.parts) for (const _ of part.text) isNew[at++] = part.isNew
  }
  const at = (index) => length(text.slice(0, index))
  for (const match of text.matchAll(HOLE)) {
    const start = at(match.index)
    hole.fill({ text: match[0], start }, start, start + length(match[0]))
  }
  for (const { start, end } of checks) check.fill(true, at(start), at(end))
  const out = []
  chars.forEach((char, i) => {
    const part = {
      isNew: isNew[i],
      over: max ? i >= max : false,
      check: check[i],
      hole: hole[i]?.text ?? null,
      holeStart: hole[i]?.start,
    }
    const last = out.at(-1)
    const same =
      last &&
      last.holeStart === part.holeStart &&
      (part.hole || ['isNew', 'over', 'check'].every((k) => last[k] === part[k]))
    if (same) last.text += char
    else out.push({ text: char, ...part })
  })
  return { parts: out, ratio }
}
