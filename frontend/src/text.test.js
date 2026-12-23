import { describe, expect, it } from 'vitest'
import { changes, fill, holes, length, segments } from './text.js'
import recording from './demo/recordings.json'

const fresh = (a, b) => changes(a, b).parts.filter((p) => p.isNew).map((p) => p.text).join('')

describe('changes', () => {
  it('marque les seuls mots nouveaux', () => {
    expect(fresh('Bonjour Inès, à jeudi.', 'Bonjour Inès, à mardi matin.')).toBe('mardi matin')
  })
  it('ne marque rien quand le texte est identique', () => {
    expect(changes('Un texte.', 'Un texte.')).toMatchObject({ ratio: 0 })
  })
})

describe('segments', () => {
  it('rend toujours le texte exact, sur tous les brouillons enregistrés', () => {
    for (const { turns } of recording.scenarios)
      turns.forEach((turn, i) => {
        const { parts } = segments(turn.reply, { max: turn.max_chars, previous: turns[i - 1]?.reply })
        expect(parts.map((p) => p.text).join('')).toBe(turn.reply)
        expect(length(turn.reply)).toBe(turn.chars)
      })
  })
  it('isole ce qui dépasse la limite, émojis compris', () => {
    expect(segments('👋👋abc', { max: 3 }).parts.filter((p) => p.over).map((p) => p.text)).toEqual(['bc'])
  })
  it('sépare deux informations manquantes voisines', () => {
    const { parts } = segments('[Prénom][Nom] ok')
    expect(parts.filter((p) => p.hole).map((p) => p.hole)).toEqual(['[Prénom]', '[Nom]'])
  })
})

describe('informations à compléter', () => {
  it('les liste sans doublon et les remplace partout', () => {
    const text = 'Chez [entreprise], [date]. [entreprise] !'
    expect(holes(text)).toEqual(['[entreprise]', '[date]'])
    expect(fill(text, '[entreprise]', 'Mirelune')).toBe('Chez Mirelune, [date]. Mirelune !')
    expect(fill(text, '[date]', '  ')).toBe(text)
  })
})
