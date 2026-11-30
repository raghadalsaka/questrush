import { gameCatalog } from 'virtual:game-catalog'
import type { Level, Term } from '../types/stage'
import { buildLevels } from '../utils/gameCatalog'

// The game's terms and stages are fixed at build time, so every screen shares one level list per term.
export const terms: readonly Term[] = gameCatalog.settings.terms
const levelsByTerm: ReadonlyMap<string, readonly Level[]> = new Map(terms.map((term) => [term.slug, buildLevels(gameCatalog, term)]))
// Slugs are unique across terms, so a past term's stage can still be practised and an old open session still found.
const levelsBySlug: ReadonlyMap<string, Level> = new Map(
  [...levelsByTerm.values()].flat().flatMap((level) => (level.stage === null ? [] : [[level.stage.slug, level] as const])),
)
export const currentTerm: Term = termForSlug(gameCatalog.settings.currentTerm) as Term
// The only levels a teacher can play officially.
export const currentLevels: readonly Level[] = levelsForTerm(currentTerm.slug)

export function termForSlug(slug: string | null): Term | null {
  return terms.find((term) => term.slug === slug) ?? null
}

export function levelsForTerm(termSlug: string): readonly Level[] {
  return levelsByTerm.get(termSlug) ?? []
}

export function levelForSlug(slug: string): Level | null {
  return levelsBySlug.get(slug) ?? null
}
