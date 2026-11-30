<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { navigateTo } from '../composables/useHashRoute'
import { usePublicClassroom } from '../composables/usePublicClassroom'
import { useTermView } from '../composables/useTermView'
import type { Student } from '../types/api'
import { levelTitle } from '../utils/progress'
import { routeHash } from '../utils/route'
import AdventureMap from './AdventureMap.vue'
import CreatorCredit from './CreatorCredit.vue'
import MessagePanel from './MessagePanel.vue'
import PawnPicker from './PawnPicker.vue'
import StudentProgressPanel from './StudentProgressPanel.vue'
import TermPicker from './TermPicker.vue'
import BrandIcon from './BrandIcon.vue'

const props = defineProps<{
  classroomSlug: string
  termSlug: string | null
}>()

const { classroom, error, load } = usePublicClassroom(props.classroomSlug)
const selectedId = ref<string | null>(null)
const lockedNotice = ref('')
const hiddenStudents = ref<readonly Student[]>([])
const progressPanel = ref<InstanceType<typeof StudentProgressPanel> | null>(null)

const { viewTerm, viewLevels, termStudents } = useTermView(() => props.termSlug, () => classroom.value)
const selectedStudent = computed(() => termStudents.value.find((student) => student.id === selectedId.value) ?? null)

onMounted(load)

watch(viewTerm, () => {
  lockedNotice.value = ''
})

// On a phone the panel sits below the map, so bring the chosen student's progress into view.
watch(selectedId, async (id) => {
  if (id === null) {
    return
  }
  await nextTick()
  const element: unknown = progressPanel.value?.$el
  if (element instanceof HTMLElement) {
    element.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
})

function selectLevel(order: number): void {
  const level = viewLevels.value.find((candidate) => candidate.order === order)
  if (level === undefined) {
    return
  }
  if (level.stage === null || level.state !== 'open') {
    lockedNotice.value = level.state === 'missing' ? '' : `${levelTitle(level)} is still locked.`
    return
  }
  navigateTo({ name: 'practice', slug: props.classroomSlug, stageSlug: level.stage.slug })
}

function toggleSelected(studentId: string): void {
  selectedId.value = selectedId.value === studentId ? null : studentId
}

function pickHidden(studentId: string): void {
  selectedId.value = studentId
  hiddenStudents.value = []
}
</script>

<template>
  <MessagePanel v-if="error !== ''" title="This classroom couldn't be opened" :message="error">
    <button type="button" class="btn btn-primary" @click="load()">Try Again</button>
  </MessagePanel>
  <p v-else-if="classroom === null" class="p-8 text-xl" role="status">Loading…</p>
  <main v-else-if="viewTerm === null" class="mx-auto grid max-w-4xl content-start gap-6 px-4 py-8">
    <header class="flex flex-wrap items-center justify-between gap-4">
      <a :href="routeHash({ name: 'classrooms' })" class="link-back">All classes</a>
      <CreatorCredit />
    </header>
    <TermPicker :classroom-name="classroom.name" :classroom-slug="classroomSlug" route-name="public" />
  </main>
  <main v-else class="grid gap-4 px-3 py-4 lg:grid-cols-[minmax(0,1fr)_28rem] lg:px-6">
    <header class="lg:col-span-2">
      <h1 class="brand-kicker text-xl"><BrandIcon />QuestRush</h1>
      <div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p class="text-lg">Tap your pawn to see your progress. Tap an open stage to practise at home.</p>
        <CreatorCredit />
      </div>
    </header>

    <section class="grid content-start gap-3" aria-label="Adventure map">
      <AdventureMap
        :levels="viewLevels"
        :current-stage-slug="classroom.currentStageSlug"
        :students="termStudents"
        :results="classroom.results"
        :selected-student-id="selectedId"
        @select-student="toggleSelected"
        @select-level="selectLevel"
        @show-list="hiddenStudents = $event"
      />
      <div v-if="selectedId !== null" class="flex justify-end">
        <button type="button" class="btn btn-small" @click="selectedId = null">Show Everyone</button>
      </div>
      <p v-if="lockedNotice !== ''" role="status" class="notice border-locked bg-locked-soft">{{ lockedNotice }}</p>
    </section>

    <aside class="grid content-start gap-4">
      <section class="panel p-4" aria-labelledby="classroom-name">
        <p class="text-base font-bold text-ink-soft">Classroom</p>
        <h2 id="classroom-name" class="font-display text-3xl leading-tight font-extrabold">{{ classroom.name }}</h2>
        <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p class="font-display text-2xl font-extrabold text-ink-soft">{{ viewTerm.title }}</p>
          <a :href="routeHash({ name: 'public', slug: classroomSlug })" class="btn btn-small">Change Exam</a>
        </div>
      </section>
      <StudentProgressPanel
        v-if="selectedStudent !== null"
        ref="progressPanel"
        :student="selectedStudent"
        :levels="viewLevels"
        :results="classroom.results"
        @show-everyone="selectedId = null"
      />
    </aside>
    <PawnPicker :students="hiddenStudents" @select="pickHidden" @close="hiddenStudents = []" />
  </main>
</template>
