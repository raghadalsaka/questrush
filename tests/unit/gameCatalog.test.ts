import { describe, expect, it } from 'vitest'
import settingsText from '../../public/game.json?raw'
import type { Term } from '../../src/types/stage'
import { buildGameCatalog, buildLevels } from '../../src/utils/gameCatalog'

const STAGE_FILES: Record<string, string> = import.meta.glob('../../public/stages/*/*.json', { query: '?raw', import: 'default', eager: true })

function stage(slug: string, order: number, unlocked: boolean = true, term: string = 'final'): { name: string; text: string } {
  return {
    name: `${term}/${slug}.json`,
    text: JSON.stringify({
      title: `Stage ${slug}`,
      slug,
      order,
      unlocked,
      settings: { secondsPerQuestion: 60, defaultQuestionsPerTeam: 5, allowCrossTeamRepeats: false },
      questions: [{ id: `${slug}-1`, prompt: 'Pick one', options: ['a', 'b', 'c', 'd'], correctIndex: 0, explanation: 'Because a.' }],
    }),
  }
}

const settings = (levels: number) => ({
  name: 'game.json',
  text: JSON.stringify({ title: 'Test game', currentTerm: 'final', terms: [{ slug: 'midterm', title: 'Midterm', levels: 2 }, { slug: 'final', title: 'Final', levels }] }),
})

describe('buildGameCatalog', () => {
  it('accepts the game settings and every stage file shipped with the site', () => {
    const files = Object.entries(STAGE_FILES).map(([file, text]) => ({ name: file.split('/').slice(-2).join('/'), text }))
    expect(files.length).toBeGreaterThan(0)
    const result = buildGameCatalog({ name: 'game.json', text: settingsText }, files)
    expect(result.ok, result.ok ? '' : result.errors.join('\n')).toBe(true)
  })

  it('sorts stages by order and keeps their lock state', () => {
    const result = buildGameCatalog(settings(3), [stage('jungle', 2, false), stage('harbour', 1)])
    expect(result.ok && result.catalog.stages.map((entry) => [entry.slug, entry.order, entry.unlocked, entry.questionCount])).toEqual([
      ['harbour', 1, true, 1],
      ['jungle', 2, false, 1],
    ])
  })

  it('reports every file problem with its file name', () => {
    const badUnlocked = JSON.parse(stage('volcano', 3).text) as Record<string, unknown>
    badUnlocked.unlocked = 'yes'
    const result = buildGameCatalog(settings(3), [
      stage('harbour', 1),
      { ...stage('jungle', 2), name: 'final/renamed.json' },
      stage('cove', 1),
      stage('far', 9),
      { name: 'final/volcano.json', text: JSON.stringify(badUnlocked) },
      { name: 'final/broken.json', text: '{' },
    ])
    const errors = result.ok ? [] : result.errors
    expect(errors).toEqual([
      'final/renamed.json: the file must be named after its slug, final/jungle.json.',
      'final/cove.json: order 1 is already used by final/harbour.json.',
      'final/far.json: order 9 is past the 3 levels of the final term in game.json.',
      'final/volcano.json: unlocked must be true or false (without quotes).',
      expect.stringMatching(/^final\/broken\.json: not valid JSON/),
    ])
  })

  it('keeps orders separate per term folder and refuses folders game.json does not list', () => {
    const result = buildGameCatalog(settings(3), [
      stage('harbour', 1),
      stage('old-harbour', 1, true, 'midterm'),
      stage('old-cove', 3, true, 'midterm'),
      stage('lost', 1, true, 'summer'),
      { ...stage('loose', 2), name: 'loose.json' },
    ])
    expect(result.ok ? [] : result.errors).toEqual([
      'midterm/old-cove.json: order 3 is past the 2 levels of the midterm term in game.json.',
      'summer/lost.json: folder "summer" is not one of the terms in game.json.',
      "loose.json: a stage file must sit in its term's folder, for example final/loose.json.",
    ])
  })

  it('refuses a slug already used in another term, since results are keyed by slug', () => {
    const result = buildGameCatalog(settings(3), [stage('harbour', 1, true, 'midterm'), stage('harbour', 1)])
    expect(result.ok ? [] : result.errors).toEqual(['final/harbour.json: slug harbour is already used in the midterm folder.'])
  })

  it('rejects invalid settings', () => {
    const text = JSON.stringify({ title: '', currentTerm: 'spring', terms: [{ slug: 'Final', title: '', levels: 0 }, { slug: 'final', title: 'Final', levels: 6 }, { slug: 'final', title: 'Again', levels: 6 }] })
    const result = buildGameCatalog({ name: 'game.json', text }, [])
    expect(result.ok ? [] : result.errors).toEqual([
      'game.json: title must be non-blank text.',
      'game.json: terms[0]: slug must be lowercase letters and digits joined by single hyphens, for example "final".',
      'game.json: terms[0]: title must be non-blank text.',
      'game.json: terms[0]: levels must be a whole number from 1 to 50.',
      'game.json: terms[2]: slug "final" is already used by another term.',
      'game.json: currentTerm must be the slug of one of the terms.',
    ])
  })
})

describe('buildLevels', () => {
  it('lists every level, marking stages without a file as missing and locked files as locked', () => {
    const result = buildGameCatalog(settings(4), [stage('harbour', 1), stage('volcano', 3, false), stage('old-harbour', 2, true, 'midterm')])
    if (!result.ok) {
      throw new Error(result.errors.join('\n'))
    }
    const [midterm, final] = result.catalog.settings.terms as [Term, Term]
    expect(buildLevels(result.catalog, midterm).map((level) => [level.order, level.state, level.stage?.slug ?? null])).toEqual([
      [1, 'missing', null],
      [2, 'open', 'old-harbour'],
    ])
    expect(buildLevels(result.catalog, final).map((level) => [level.order, level.state, level.stage?.slug ?? null])).toEqual([
      [1, 'open', 'harbour'],
      [2, 'missing', null],
      [3, 'locked', 'volcano'],
      [4, 'missing', null],
    ])
  })
})
