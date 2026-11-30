import { computed, type ComputedRef } from 'vue'
import { levelsForTerm, termForSlug } from '../services/game'
import type { Result, Student } from '../types/api'
import type { Level, Term } from '../types/stage'
import { withTermStars } from '../utils/progress'

interface ClassroomProgress {
  students: readonly Student[]
  results: readonly Result[]
}

// The exam shown on a class map: null until one is picked, so the screen shows the exam picker.
export function useTermView(termSlug: () => string | null, classroom: () => ClassroomProgress | null) {
  const viewTerm: ComputedRef<Term | null> = computed(() => termForSlug(termSlug()))
  const viewLevels: ComputedRef<readonly Level[]> = computed(() => levelsForTerm(viewTerm.value?.slug ?? ''))
  const termStudents: ComputedRef<Student[]> = computed(() => {
    const current = classroom()
    return current === null ? [] : withTermStars(current.students, current.results, viewLevels.value)
  })
  return { viewTerm, viewLevels, termStudents }
}
