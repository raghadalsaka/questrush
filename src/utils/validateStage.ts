import { MAX_DESCRIPTION_LENGTH, MAX_LEVELS } from '../config.ts'
import type { GameSettings, StageLoadResult, Term } from '../types/stage.ts'
import { isIntegerInRange } from './numbers.ts'
import { validateContest } from './validateContest.ts'

type JsonObject = Record<string, unknown>

const TERM_SLUG_PATTERN: RegExp = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// The Quizrush rules apply unchanged; a stage adds order, unlocked and an optional description.
export function validateStage(data: unknown): StageLoadResult {
  const contest = validateContest(data)
  const errors = contest.ok ? [] : [...contest.errors]
  if (!isObject(data)) {
    return { ok: false, errors }
  }
  if (!isIntegerInRange(data.order, 1, MAX_LEVELS)) {
    errors.push(`order must be a whole number from 1 to ${MAX_LEVELS}.`)
  }
  if (typeof data.unlocked !== 'boolean') {
    errors.push('unlocked must be true or false (without quotes).')
  }
  const description = data.description ?? ''
  if (typeof description !== 'string' || description.length > MAX_DESCRIPTION_LENGTH) {
    errors.push(`description must be text of at most ${MAX_DESCRIPTION_LENGTH} characters.`)
  }
  if (errors.length > 0 || !contest.ok) {
    return { ok: false, errors }
  }
  return {
    ok: true,
    stage: { ...contest.contest, order: data.order as number, unlocked: data.unlocked as boolean, description: (description as string).trim() },
  }
}

export function validateGameSettings(data: unknown): { ok: true; settings: GameSettings } | { ok: false; errors: string[] } {
  if (!isObject(data)) {
    return { ok: false, errors: ['game.json must contain one JSON object with title, currentTerm and terms.'] }
  }
  const errors: string[] = []
  if (typeof data.title !== 'string' || data.title.trim() === '') {
    errors.push('title must be non-blank text.')
  }
  const terms: Term[] = []
  if (!Array.isArray(data.terms) || data.terms.length === 0) {
    errors.push('terms must be a list with at least one term.')
  } else {
    data.terms.forEach((entry: unknown, index: number) => {
      const term = validateTerm(entry, `terms[${index}]`, errors)
      if (term === null) {
        return
      }
      if (terms.some((earlier) => earlier.slug === term.slug)) {
        errors.push(`terms[${index}]: slug "${term.slug}" is already used by another term.`)
        return
      }
      terms.push(term)
    })
  }
  if (!terms.some((term) => term.slug === data.currentTerm)) {
    errors.push('currentTerm must be the slug of one of the terms.')
  }
  if (errors.length > 0) {
    return { ok: false, errors }
  }
  return { ok: true, settings: { title: (data.title as string).trim(), currentTerm: data.currentTerm as string, terms } }
}

function validateTerm(data: unknown, where: string, errors: string[]): Term | null {
  if (!isObject(data)) {
    errors.push(`${where} must be an object with slug, title and levels.`)
    return null
  }
  const before = errors.length
  if (typeof data.slug !== 'string' || !TERM_SLUG_PATTERN.test(data.slug)) {
    errors.push(`${where}: slug must be lowercase letters and digits joined by single hyphens, for example "final".`)
  }
  if (typeof data.title !== 'string' || data.title.trim() === '') {
    errors.push(`${where}: title must be non-blank text.`)
  }
  if (!isIntegerInRange(data.levels, 1, MAX_LEVELS)) {
    errors.push(`${where}: levels must be a whole number from 1 to ${MAX_LEVELS}.`)
  }
  if (errors.length > before) {
    return null
  }
  return { slug: data.slug as string, title: (data.title as string).trim(), levels: data.levels as number }
}
