import type { GameCatalog, Level, StageInfo, Term } from '../types/stage.ts'
import { describeError } from './errors.ts'
import { validateGameSettings, validateStage } from './validateStage.ts'

export interface JsonFile {
  name: string
  text: string
}

export type GameCatalogResult = { ok: true; catalog: GameCatalog } | { ok: false; errors: string[] }

function parse(file: JsonFile, errors: string[]): unknown {
  try {
    return JSON.parse(file.text)
  } catch (error) {
    errors.push(`${file.name}: not valid JSON: ${describeError(error)}`)
    return undefined
  }
}

// Checks game.json and every stage file together. Stage file names are <term>/<slug>.json: the folder is the term,
// slugs are unique across terms (results are keyed by stage slug alone), and orders are unique within their term's levels.
export function buildGameCatalog(settingsFile: JsonFile, stageFiles: readonly JsonFile[]): GameCatalogResult {
  const errors: string[] = []
  const settingsData = parse(settingsFile, errors)
  const settings = settingsData === undefined ? null : validateGameSettings(settingsData)
  if (settings !== null && !settings.ok) {
    errors.push(...settings.errors.map((error) => `${settingsFile.name}: ${error}`))
  }
  const stages: StageInfo[] = []
  for (const file of stageFiles) {
    const data = parse(file, errors)
    if (data === undefined) {
      continue
    }
    const result = validateStage(data)
    if (!result.ok) {
      errors.push(...result.errors.map((error) => `${file.name}: ${error}`))
      continue
    }
    const { slug, order, title, description, unlocked, questions } = result.stage
    const folders = file.name.split('/')
    if (folders.length !== 2) {
      errors.push(`${file.name}: a stage file must sit in its term's folder, for example final/${slug}.json.`)
      continue
    }
    const [term, fileName] = folders as [string, string]
    if (fileName !== `${slug}.json`) {
      errors.push(`${file.name}: the file must be named after its slug, ${term}/${slug}.json.`)
      continue
    }
    const stageTerm = settings?.ok ? settings.settings.terms.find((candidate) => candidate.slug === term) : undefined
    if (settings?.ok && stageTerm === undefined) {
      errors.push(`${file.name}: folder "${term}" is not one of the terms in ${settingsFile.name}.`)
      continue
    }
    const sameSlug = stages.find((stage) => stage.slug === slug)
    if (sameSlug !== undefined) {
      errors.push(`${file.name}: slug ${slug} is already used in the ${sameSlug.term} folder.`)
      continue
    }
    const earlier = stages.find((stage) => stage.term === term && stage.order === order)
    if (earlier !== undefined) {
      errors.push(`${file.name}: order ${order} is already used by ${term}/${earlier.slug}.json.`)
      continue
    }
    if (stageTerm !== undefined && order > stageTerm.levels) {
      errors.push(`${file.name}: order ${order} is past the ${stageTerm.levels} levels of the ${term} term in ${settingsFile.name}.`)
      continue
    }
    stages.push({ slug, term, order, title, description, unlocked, questionCount: questions.length })
  }
  if (errors.length > 0 || settings === null || !settings.ok) {
    return { ok: false, errors }
  }
  stages.sort((a, b) => a.order - b.order)
  return { ok: true, catalog: { settings: settings.settings, stages } }
}

// Every level the term promises, in order; a level with no stage file yet is "missing".
export function buildLevels(catalog: GameCatalog, term: Term): Level[] {
  return Array.from({ length: term.levels }, (_, index) => {
    const order = index + 1
    const stage = catalog.stages.find((candidate) => candidate.term === term.slug && candidate.order === order) ?? null
    if (stage === null) {
      return { order, state: 'missing', stage }
    }
    return { order, state: stage.unlocked ? 'open' : 'locked', stage }
  })
}
