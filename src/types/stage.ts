import type { Contest } from './contest.ts'

// A term is one map, such as the midterm or the final; only the current term can be played officially.
export interface Term {
  slug: string
  title: string
  levels: number
}

export interface GameSettings {
  title: string
  currentTerm: string
  terms: Term[]
}

// A stage file is a Quizrush contest plus its place on the map and whether it can be played.
export interface StageFile extends Contest {
  order: number
  description: string
  unlocked: boolean
}

// term is the folder the stage file sits in under stages/.
export interface StageInfo {
  slug: string
  term: string
  order: number
  title: string
  description: string
  unlocked: boolean
  questionCount: number
}

export interface GameCatalog {
  settings: GameSettings
  stages: StageInfo[]
}

export type LevelState = 'open' | 'locked' | 'missing'

export interface Level {
  order: number
  state: LevelState
  stage: StageInfo | null
}

export type StageLoadResult = { ok: true; stage: StageFile } | { ok: false; errors: string[] }
