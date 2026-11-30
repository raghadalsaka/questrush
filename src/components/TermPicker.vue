<script setup lang="ts">
import { currentTerm, terms } from '../services/game'
import { routeHash } from '../utils/route'
import ClassroomCard from './ClassroomCard.vue'

defineProps<{
  classroomName: string
  classroomSlug: string
  routeName: 'classroom' | 'public'
}>()
</script>

<template>
  <section class="grid content-start gap-6" aria-labelledby="term-heading">
    <div class="grid gap-1">
      <h1 class="font-display text-hero">{{ classroomName }}</h1>
      <p id="term-heading" class="font-display text-3xl font-extrabold text-ink-soft">Pick the exam</p>
    </div>
    <ul class="grid gap-3 sm:grid-cols-2">
      <li v-for="term in terms" :key="term.slug">
        <ClassroomCard :href="routeHash({ name: routeName, slug: classroomSlug, term: term.slug })" :name="term.title">
          <span v-if="term.slug === currentTerm.slug" class="text-lg text-ink-soft">Current exam</span>
        </ClassroomCard>
      </li>
    </ul>
  </section>
</template>
