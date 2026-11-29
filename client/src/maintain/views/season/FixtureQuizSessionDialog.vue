<template>
  <v-dialog :model-value="modelValue" max-width="800" @update:model-value="close">
    <v-card>
      <v-card-title>Quizmaster Session</v-card-title>
      <v-card-text>
        <div class="text-subtitle-1 font-weight-bold mb-4">{{ fixtureLabel }}</div>
        <v-alert v-if="error" type="error" class="mb-4">{{ error }}</v-alert>
        <div v-if="loading" class="text-body-2 text-medium-emphasis py-4">
          Loading quizmaster session…
        </div>
        <div v-else-if="session" data-test="quiz-session-details">
          <section class="session-section">
            <h3 class="session-section-title">Match state</h3>
            <dl class="session-facts">
              <div class="session-fact">
                <dt>Score</dt>
                <dd>{{ session.score.home }} – {{ session.score.away }}</dd>
              </div>
              <div class="session-fact">
                <dt>Beer round</dt>
                <dd>{{ session.beerRoundScore.home }} – {{ session.beerRoundScore.away }}</dd>
              </div>
              <div class="session-fact">
                <dt>Home plays A first half</dt>
                <dd>{{ session.homeIsAFirstHalf ? 'Yes' : 'No' }}</dd>
              </div>
              <div class="session-fact">
                <dt>Step</dt>
                <dd>{{ stepLabel(session.step) }}</dd>
              </div>
              <div class="session-fact">
                <dt>Position</dt>
                <dd>{{ positionLabel(session.matchPosition) }}</dd>
              </div>
              <div class="session-fact">
                <dt>Last updated</dt>
                <dd>{{ formatDate(session.updatedAt) }}</dd>
              </div>
            </dl>
          </section>

          <section class="session-section">
            <h3 class="session-section-title">Players</h3>
            <dl class="session-facts">
              <div class="session-fact">
                <dt>Home</dt>
                <dd>{{ playersLabel(session.homePlayers) }}</dd>
              </div>
              <div class="session-fact">
                <dt>Away</dt>
                <dd>{{ playersLabel(session.awayPlayers) }}</dd>
              </div>
            </dl>
          </section>

          <section class="session-section">
            <h3 class="session-section-title">Outcomes</h3>
            <table v-if="sessionOutcomes.length" class="session-table">
              <thead>
                <tr>
                  <th>Round / Question</th>
                  <th>Outcome</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in sessionOutcomes" :key="row.key">
                  <td>{{ roundQuestionLabel(row.key) }}</td>
                  <td>{{ row.outcome }}</td>
                </tr>
              </tbody>
            </table>
            <div v-else class="text-body-2 text-medium-emphasis">None recorded</div>
          </section>

          <section class="session-section">
            <h3 class="session-section-title">Spares</h3>
            <table v-if="sessionSpares.length" class="session-table">
              <thead>
                <tr>
                  <th>Round / Question</th>
                  <th>Number</th>
                  <th>Question</th>
                  <th>Answer</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="spare in sessionSpares" :key="spare.key">
                  <td>{{ roundQuestionLabel(spare.key) }}</td>
                  <td>{{ spare.number }}</td>
                  <td>{{ spare.question }}</td>
                  <td>{{ spare.answer }}</td>
                </tr>
              </tbody>
            </table>
            <div v-else class="text-body-2 text-medium-emphasis">None recorded</div>
          </section>

          <section class="session-section">
            <h3 class="session-section-title">Jokers</h3>
            <table v-if="sessionJokers.length" class="session-table">
              <thead>
                <tr>
                  <th>Round</th>
                  <th>Home joker</th>
                  <th>Away joker</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="joker in sessionJokers" :key="joker.round">
                  <td>{{ roundLabel(joker.round) }}</td>
                  <td>{{ joker.home ?? '—' }}</td>
                  <td>{{ joker.away ?? '—' }}</td>
                </tr>
              </tbody>
            </table>
            <div v-else class="text-body-2 text-medium-emphasis">None recorded</div>
          </section>

          <section class="session-section">
            <h3 class="session-section-title">Category assignments</h3>
            <div v-if="sessionCategoryAssignments.length">
              <div
                v-for="assignments in sessionCategoryAssignments"
                :key="assignments.round"
                class="session-category-round"
              >
                <div class="text-subtitle-2 font-weight-bold">
                  {{ roundLabel(assignments.round) }}
                </div>
                <dl class="session-facts">
                  <div class="session-fact">
                    <dt>Home</dt>
                    <dd>{{ assignmentsLabel(assignments.home) }}</dd>
                  </div>
                  <div class="session-fact">
                    <dt>Away</dt>
                    <dd>{{ assignmentsLabel(assignments.away) }}</dd>
                  </div>
                </dl>
              </div>
            </div>
            <div v-else class="text-body-2 text-medium-emphasis">None recorded</div>
          </section>

          <section class="session-section">
            <h3 class="session-section-title">Tie-break</h3>
            <dl class="session-facts">
              <div class="session-fact">
                <dt>Section index</dt>
                <dd>{{ session.tieBreakSectionIndex ?? '—' }}</dd>
              </div>
              <div class="session-fact">
                <dt>Away call</dt>
                <dd>{{ session.tieBreakCoinToss?.awayCall ?? '—' }}</dd>
              </div>
              <div class="session-fact">
                <dt>Toss</dt>
                <dd>{{ session.tieBreakCoinToss?.toss ?? '—' }}</dd>
              </div>
            </dl>
            <table v-if="sessionTieBreakMarks.length" class="session-table mt-2">
              <thead>
                <tr>
                  <th>Section / Question</th>
                  <th>Home</th>
                  <th>Away</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="marks in sessionTieBreakMarks" :key="marks.key">
                  <td>{{ roundQuestionLabel(marks.key) }}</td>
                  <td>{{ markLabel(marks.home) }}</td>
                  <td>{{ markLabel(marks.away) }}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section class="session-section">
            <h3 class="session-section-title">Undo history</h3>
            <ol v-if="session.history.length" class="session-history">
              <li v-for="(entry, index) in session.history" :key="index">
                {{ entry.score.home }} – {{ entry.score.away }}
                <span class="text-medium-emphasis">({{ entry.key }})</span>
              </li>
            </ol>
            <div v-else class="text-body-2 text-medium-emphasis">None recorded</div>
          </section>

          <section v-if="session.report" class="session-section">
            <h3 class="session-section-title">Generated report</h3>
            <div class="text-body-2 text-medium-emphasis mb-2">
              Model: {{ session.report.model }}
            </div>
            <QlMarkdown :text="session.report.text" />
          </section>
        </div>
        <div v-else class="text-body-2 text-medium-emphasis">
          No quizmaster session has been saved for this fixture.
        </div>
      </v-card-text>
      <v-card-actions>
        <v-spacer></v-spacer>
        <v-btn color="secondary" @click="close">Close</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { loadQuizSession, type QuizSession } from '@/services/QuizMasterSession'
import QlMarkdown from '@/site/components/text/QlMarkdown.vue'

const props = defineProps<{
  modelValue: boolean
  fixturePath: string
  fixtureLabel: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

const loading = ref(false)
const error = ref('')
const session = ref<QuizSession>()

const sessionOutcomes = computed(() =>
  Object.entries(session.value?.outcomes ?? {}).map(([key, outcome]) => ({ key, outcome })),
)
const sessionSpares = computed(() =>
  Object.entries(session.value?.spares ?? {}).map(([key, spare]) => ({ key, ...spare })),
)
const sessionJokers = computed(() =>
  Object.entries(session.value?.jokers ?? {}).map(([round, joker]) => ({ round, ...joker })),
)
const sessionCategoryAssignments = computed(() =>
  Object.entries(session.value?.categoryAssignments ?? {}).map(([round, assignments]) => ({
    round,
    ...assignments,
  })),
)
const sessionTieBreakMarks = computed(() =>
  Object.entries(session.value?.tieBreakMarks ?? {}).map(([key, marks]) => ({ key, ...marks })),
)

const load = async () => {
  loading.value = true
  error.value = ''
  session.value = undefined
  try {
    session.value = await loadQuizSession(props.fixturePath)
  } catch {
    error.value = 'Could not load quizmaster session'
  } finally {
    loading.value = false
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) void load()
  },
  { immediate: true },
)

const close = () => emit('update:modelValue', false)

const stepLabel = (step: QuizSession['step']) => (step === 2 ? 'Match' : 'Result')

const phaseLabel = (phase: QuizSession['matchPosition']['phase']) =>
  ({
    rounds: 'Main rounds',
    tiebreak: 'Tie-break',
    beer: 'Beer round',
  })[phase]

const positionLabel = (position: QuizSession['matchPosition']) =>
  `${phaseLabel(position.phase)} — Round ${position.roundIndex + 1}, Question ${position.questionIndex + 1}`

const playersLabel = (players: string[]) => (players.length ? players.join(', ') : '—')

const assignmentsLabel = (assignments: Record<string, string>) => {
  const entries = Object.entries(assignments)
  return entries.length ? entries.map(([subject, player]) => `${subject}: ${player}`).join(', ') : '—'
}

const roundQuestionLabel = (key: string) => {
  const [round, question] = key.split(':').map(Number)
  return `Round ${round + 1}, Question ${question + 1}`
}

const roundLabel = (roundIndex: string | number) => `Round ${Number(roundIndex) + 1}`

const markLabel = (value?: boolean) =>
  value === true ? 'Correct' : value === false ? 'Incorrect' : '—'

const formatDate = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}
</script>

<style scoped>
.session-section {
  margin-bottom: 1.5rem;
}

.session-section-title {
  font-size: 0.875rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: rgba(var(--v-theme-on-surface), 0.6);
  margin-bottom: 0.5rem;
}

.session-facts {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 0.25rem 1rem;
  margin: 0;
}

.session-fact {
  display: contents;
}

.session-fact dt {
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), 0.7);
}

.session-fact dd {
  margin: 0;
  word-break: break-word;
}

.session-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

.session-table th,
.session-table td {
  text-align: left;
  vertical-align: top;
  padding: 0.4rem 0.6rem;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  word-break: break-word;
}

.session-table th {
  color: rgba(var(--v-theme-on-surface), 0.6);
  font-weight: 600;
}

.session-category-round {
  margin-bottom: 0.75rem;
}

.session-history {
  margin: 0;
  padding-left: 1.25rem;
}

.session-history li {
  margin-bottom: 0.25rem;
}
</style>
