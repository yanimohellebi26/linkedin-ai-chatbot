import { describe, expect, it } from 'vitest'
import { UI, initialLanguage } from './i18n.js'
import { changes, fill, holes, length, segments, unknowns } from './text.js'
import recording from './demo/recordings.json'

const fresh = (a, b) =>
  changes(a, b)
    .parts.filter((p) => p.isNew)
    .map((p) => p.text)
    .join('')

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
        const { parts } = segments(turn.reply, {
          max: turn.max_chars,
          previous: turns[i - 1]?.reply,
          checks: unknowns(turn.reply, ''),
        })
        expect(parts.map((p) => p.text).join('')).toBe(turn.reply)
        expect(length(turn.reply)).toBe(turn.chars)
      })
  })
  it('isole ce qui dépasse la limite, émojis compris', () => {
    expect(
      segments('👋👋abc', { max: 3 })
        .parts.filter((p) => p.over)
        .map((p) => p.text),
    ).toEqual(['bc'])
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

describe('chiffres et noms à vérifier', () => {
  const found = (text, source) => unknowns(text, source).map((u) => u.text)
  it('signale ce que la demande ne contient pas', () => {
    expect(found('Bonjour Inès, appelons-nous 10 minutes avec Paul Renard.', 'Inès Valmont')).toEqual([
      '10',
      'Paul Renard',
    ])
  })
  it('ignore les débuts de phrase, les crochets et les mots-dièse', () => {
    expect(found('Bonjour,\n\nMerci. Voilà [Votre Nom] #Tests2026', '')).toEqual([])
  })
  it('accepte une heure écrite autrement', () => {
    expect(found('Mardi à 10:00 ou 11:30', 'mardi à 10 h')).toEqual(['11:30'])
  })
  it('compare sans tenir compte des majuscules ni des accents', () => {
    expect(found('Le poste de Développeur à Lyon', 'developpeur, LYON')).toEqual([])
  })
})

describe('langues', () => {
  const shape = (value) =>
    value && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]))
      : typeof value
  it('ont exactement les mêmes textes, sauf les erreurs propres à l’anglais', () => {
    const { errors: fr, ...french } = shape(UI.fr)
    const { errors: en, ...english } = shape(UI.en)
    expect(english).toEqual(french)
    expect(en).toMatchObject(fr)
  })
  it('suivent l’adresse, puis le dernier choix, puis le navigateur', () => {
    expect(initialLanguage('?lang=en', 'fr', 'fr-FR')).toBe('en')
    expect(initialLanguage('?lang=xx', 'fr', 'en-US')).toBe('fr')
    expect(initialLanguage('', null, 'fr-CA')).toBe('fr')
    expect(initialLanguage('', null, 'de')).toBe('en')
  })
})
