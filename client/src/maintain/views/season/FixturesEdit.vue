<template>
  <v-container v-if="fixtures">
    <v-form ref="form" v-model="valid">
      <v-card>
        <v-card-title> {{ isNew ? 'Add' : 'Edit' }} Fixture Group </v-card-title>
        <v-card-text>
          <v-text-field
            v-model="fixtures.description"
            label="Description"
            :rules="[rules.required('Description')]"
          ></v-text-field>
          <v-text-field
            v-model="fixtures.date"
            label="Date"
            type="date"
            :rules="[rules.required('Date')]"
          ></v-text-field>
          <v-text-field
            v-model="fixtures.start"
            label="Start Time"
            placeholder="20:00"
          ></v-text-field>
          <v-text-field v-model="fixtures.questionsUrl" label="Questions URL"></v-text-field>
        </v-card-text>
        <v-card-actions>
          <v-spacer></v-spacer>
          <v-btn color="secondary" @click="back">Cancel</v-btn>
          <v-btn color="primary" @click="save" :disabled="!valid">Save</v-btn>
        </v-card-actions>
      </v-card>
    </v-form>

    <v-card class="mt-4" v-if="!isNew">
      <v-card-title>AI Results Summary</v-card-title>
      <v-card-text>
        <v-alert v-if="summarySuccessMessage" type="success" class="mb-4">
          {{ summarySuccessMessage }}
        </v-alert>
        <v-alert v-if="summaryErrorMessage" type="error" class="mb-4">
          {{ summaryErrorMessage }}
        </v-alert>
        <div v-if="hasResultsSummary" data-test="results-summary-text">
          <TextEdit v-model="summaryText" @save="saveSummaryText" />
        </div>
        <div v-else class="text-body-2 text-medium-emphasis">
          No AI summary has been generated for this fixture group yet.
        </div>
      </v-card-text>
      <v-card-actions>
        <v-spacer></v-spacer>
        <v-btn
          data-test="regenerate-summary-button"
          color="primary"
          :loading="regeneratingSummary"
          :disabled="regeneratingSummary"
          @click="regenerateSummary"
        >
          Regenerate AI Summary
        </v-btn>
      </v-card-actions>
    </v-card>

    <v-card class="mt-4" v-if="!isNew">
      <v-card-title>
        Fixtures
        <v-spacer></v-spacer>
        <v-btn
          data-test="add-fixture-button"
          color="primary"
          @click="addFixture"
          :disabled="unallocatedTeams.length < 2"
          >Add Fixture</v-btn
        >
      </v-card-title>
      <v-list>
        <v-list-item
          data-test="fixture-list-item"
          v-for="fix in fixtureList"
          :key="fix.id"
          @click="editFixture(fix)"
        >
          <v-list-item-title>
            {{ nameFor(fix.home?.id) }} vs {{ nameFor(fix.away?.id) }}
          </v-list-item-title>
          <template v-slot:append>
            <v-chip
              v-if="fixtureVenueDiffersFromHomeVenue(fix, teams)"
              data-test="fixture-venue-warning"
              class="mr-2"
              color="warning"
              size="small"
              title="Fixture venue differs from home team venue"
              variant="tonal"
            >
              Venue differs
            </v-chip>
            <v-btn
              data-test="view-match-details-button"
              icon="mdi-eye"
              variant="text"
              title="View match details"
              @click.stop="viewMatchDetails(fix)"
            ></v-btn>
            <v-btn
              data-test="view-quiz-session-button"
              icon="mdi-code-json"
              variant="text"
              title="View quizmaster session data"
              @click.stop="viewQuizSession(fix)"
            ></v-btn>
            <v-btn
              icon="mdi-delete"
              variant="text"
              color="error"
              @click.stop="removeFixture(fix)"
            ></v-btn>
          </template>
        </v-list-item>
      </v-list>
    </v-card>

    <v-dialog v-model="showFixtureDialog" persistent max-width="600">
      <v-card>
        <v-card-title
          >{{ fixtureToEdit && fixtureToEdit.id ? 'Edit' : 'Add' }} Fixture</v-card-title
        >
        <v-card-text>
          <v-select
            data-test="home-team-select"
            v-model="fixtureToEdit.homePath"
            :items="availableTeamsForFixture('home')"
            item-title="name"
            item-value="path"
            label="Home Team"
            @update:model-value="setHomeTeam"
          ></v-select>
          <v-select
            data-test="away-team-select"
            v-model="fixtureToEdit.awayPath"
            :items="availableTeamsForFixture('away')"
            item-title="name"
            item-value="path"
            label="Away Team"
          ></v-select>
          <v-select
            data-test="venue-select"
            v-model="fixtureToEdit.venuePath"
            :items="venues"
            item-title="name"
            item-value="path"
            label="Venue"
          ></v-select>

          <template v-if="fixtureToEdit && fixtureToEdit.id && fixtureToEdit.result">
            <v-divider class="my-2"></v-divider>
            <v-row>
              <v-col cols="6">
                <v-text-field
                  type="number"
                  v-model.number="fixtureToEdit.result.homeScore"
                  label="Home Score"
                ></v-text-field>
              </v-col>
              <v-col cols="6">
                <v-text-field
                  type="number"
                  v-model.number="fixtureToEdit.result.awayScore"
                  label="Away Score"
                ></v-text-field>
              </v-col>
            </v-row>
            <v-text-field v-model="fixtureToEdit.result.note" label="Result Note"></v-text-field>
          </template>
          <template v-else-if="fixtureToEdit && fixtureToEdit.id && !fixtureToEdit.result">
            <v-row>
              <v-col>
                <v-btn color="primary" @click="createResult">Create Result</v-btn>
              </v-col>
            </v-row>
          </template>
        </v-card-text>
        <v-card-actions>
          <v-spacer></v-spacer>
          <v-btn color="secondary" @click="showFixtureDialog = false">Cancel</v-btn>
          <v-btn
            data-test="save-fixture-button"
            color="primary"
            @click="saveFixture"
            :disabled="!canSaveFixture"
            >Save</v-btn
          >
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="showMatchDetailsDialog" max-width="800">
      <v-card>
        <v-card-title>Match Details</v-card-title>
        <v-card-text>
          <div v-if="matchDetailsFixture" class="text-subtitle-1 font-weight-bold mb-4">
            {{ nameFor(matchDetailsFixture.home?.id) }} vs
            {{ nameFor(matchDetailsFixture.away?.id) }}
            <span v-if="matchDetailsFixture.result" class="text-medium-emphasis">
              ({{ matchDetailsFixture.result.homeScore }} -
              {{ matchDetailsFixture.result.awayScore }})
            </span>
          </div>
          <v-alert v-if="matchDetailsError" type="error" class="mb-4">
            {{ matchDetailsError }}
          </v-alert>
          <div v-if="loadingMatchDetails" class="text-body-2 text-medium-emphasis py-4">
            Loading match details…
          </div>
          <template v-else-if="matchDetails.length">
            <div
              v-for="detail in matchDetails"
              :key="detail.id"
              class="match-detail mb-4"
              data-test="match-detail"
            >
              <div class="text-subtitle-2 font-weight-bold mb-2">
                Report by {{ detail.teamName }}
              </div>
              <QlMarkdown v-if="detail.text !== undefined" :text="detail.text" />
              <div v-else class="text-body-2 text-medium-emphasis">Report text unavailable.</div>
            </div>
          </template>
          <div v-else class="text-body-2 text-medium-emphasis">
            No match details have been submitted for this fixture yet.
          </div>
        </v-card-text>
        <v-card-actions>
          <v-spacer></v-spacer>
          <v-btn color="secondary" @click="showMatchDetailsDialog = false">Close</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <FixtureQuizSessionDialog
      v-model="showQuizSessionDialog"
      :fixture-path="quizSessionFixture?.path ?? ''"
      :fixture-label="quizSessionLabel"
    />
  </v-container>
</template>

<script setup lang="ts">
import axios from 'axios'
import { ref, onMounted, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import FixturesDAO, { fixtureDAO, reportDAO } from '@/dao/FixturesDAO'
import TextDAO from '@/dao/TextDAO'
import TeamDAO from '@/dao/TeamDAO'
import VenueDAO from '@/dao/VenueDAO'
import type Team from '@/entity/Team'
import type Fixtures from '@/entity/Fixtures'
import type { Fixture, Report } from '@/entity/Fixtures'
import type Text from '@/entity/Text'
import type Venue from '@/entity/Venue'
import { newEntityIdentity } from '@/maintain/utils/entityIds'
import { useValidations } from '@/site/components/Validation'
import TextEdit from '@/site/components/text/TextEdit.vue'
import QlMarkdown from '@/site/components/text/QlMarkdown.vue'
import FixtureQuizSessionDialog from './FixtureQuizSessionDialog.vue'
import {
  applyHomeTeamSelection,
  availableTeamsForFixtureSlot,
  canSaveFixtureEdit,
  fixtureVenueDiffersFromHomeVenue,
  toFixtureEntity,
  type FixtureEdit,
  unallocatedFixtureTeams,
} from './fixtureEditHelpers'

const route = useRoute()
const router = useRouter()
const rules = useValidations()

const fixtures = ref<Fixtures | null>(null)
const fixtureList = ref<Fixture[]>([])
const teams = ref<Team[]>([])
const venues = ref<Venue[]>([])
const summaryText = ref<Text | undefined>()
const valid = ref(false)
const regeneratingSummary = ref(false)
const summarySuccessMessage = ref('')
const summaryErrorMessage = ref('')

const isNew = computed(() => route.params.id === 'new')
const seasonId = computed(() => route.params.seasonId as string)
const competitionId = computed(() => route.params.competitionId as string)
const unallocatedTeams = computed(() => unallocatedFixtureTeams(teams.value, fixtureList.value))
const hasResultsSummary = computed(() => summaryText.value !== undefined)

onMounted(async () => {
  const compPath = `season/${seasonId.value}/competition/${competitionId.value}`
  if (isNew.value) {
    fixtures.value = {
      id: '',
      path: `${compPath}/fixtures`,
      description: '',
      date: '',
      start: '20:00',
      questionsUrl: '',
    } as Fixtures
  } else {
    const id = route.params.id as string
    const path = `${compPath}/fixtures/${id}`
    fixtures.value = (await FixturesDAO.getDataByPath(path)) || null
    if (fixtures.value) {
      await loadSummaryText()
      fixtureList.value = await fixtureDAO.entities(fixtureDAO.subCollection(path))
      teams.value = (await TeamDAO.list()) || []
      venues.value = (await VenueDAO.list()) || []
    }
  }
  // load teams/venues when creating new as well
  if (isNew.value) {
    teams.value = (await TeamDAO.list()) || []
    venues.value = (await VenueDAO.list()) || []
  }
})

const nameFor = (id?: string) => {
  if (!id) return ''
  const t = teams.value.find((x) => x.id === id)
  return t ? t.name : id
}

watch(
  summaryText,
  (value) => {
    if (!fixtures.value || !value) return
    fixtures.value.resultsSummary = TextDAO.getByPath(value)
  },
  { deep: true },
)

const showFixtureDialog = ref(false)
const fixtureToEdit = ref<FixtureEdit>({} as FixtureEdit)
const canSaveFixture = computed(() => canSaveFixtureEdit(fixtureToEdit.value))

interface MatchDetail {
  id: string
  teamName: string
  text?: string
}

const showMatchDetailsDialog = ref(false)
const loadingMatchDetails = ref(false)
const matchDetailsError = ref('')
const matchDetailsFixture = ref<Fixture>()
const matchDetails = ref<MatchDetail[]>([])

const teamNameForReport = (report: Report) =>
  teams.value.find((team) => team.id === report.team.id)?.name ?? report.team.id

const viewMatchDetails = async (fix: Fixture) => {
  showMatchDetailsDialog.value = true
  loadingMatchDetails.value = true
  matchDetailsError.value = ''
  matchDetailsFixture.value = fix
  matchDetails.value = []
  try {
    const reports = await reportDAO.entities(reportDAO.subCollection(fix.path))
    matchDetails.value = await Promise.all(
      reports.map(async (report) => {
        const text = await TextDAO.getData(report.text)
        return {
          id: report.id,
          teamName: teamNameForReport(report),
          text: text?.text,
        }
      }),
    )
  } catch {
    matchDetailsError.value = 'Could not load match details'
  } finally {
    loadingMatchDetails.value = false
  }
}

const showQuizSessionDialog = ref(false)
const quizSessionFixture = ref<Fixture>()

const quizSessionLabel = computed(() =>
  quizSessionFixture.value
    ? `${nameFor(quizSessionFixture.value.home?.id)} vs ${nameFor(quizSessionFixture.value.away?.id)}`
    : '',
)

const viewQuizSession = (fix: Fixture) => {
  quizSessionFixture.value = fix
  showQuizSessionDialog.value = true
}

const availableTeamsForFixture = (slot: 'home' | 'away') => {
  return availableTeamsForFixtureSlot(teams.value, fixtureList.value, fixtureToEdit.value, slot)
}

const setHomeTeam = (homePath: string | null) => {
  fixtureToEdit.value = applyHomeTeamSelection(fixtureToEdit.value, teams.value, homePath)
}

const editFixture = (fix: Fixture) => {
  fixtureToEdit.value = {
    ...fix,
    homePath: fix.home?.path,
    awayPath: fix.away?.path,
    venuePath: fix.venue?.path,
  } as FixtureEdit
  showFixtureDialog.value = true
}

const createResult = async () => {
  if (!fixtureToEdit.value) return
  if (!fixtureToEdit.value.id) return
  fixtureToEdit.value.result = { homeScore: 0, awayScore: 0, note: '' }
  const toSave = toFixtureEntity(fixtureToEdit.value)
  await fixtureDAO.save(toSave)
  void refreshFixtureIndex()
  const idx = fixtureList.value.findIndex((f) => f.id === toSave.id)
  if (idx >= 0) {
    fixtureList.value[idx] = { ...toSave }
  } else {
    fixtureList.value.push({ ...toSave })
  }
  // keep dialog open so user can edit the newly-created result
}

const addFixture = () => {
  if (!fixtures.value) return
  fixtureToEdit.value = {
    id: '',
    homePath: '',
    awayPath: '',
    venuePath: '',
    path: '',
  }
  showFixtureDialog.value = true
}

const saveFixture = async () => {
  if (!fixtureToEdit.value || !fixtures.value) return
  // ensure id
  if (!fixtureToEdit.value.id) {
    fixtureToEdit.value = {
      ...fixtureToEdit.value,
      ...newEntityIdentity(`${fixtures.value.path}/fixture`),
    }
  }
  // convert selected paths to DocumentReferences
  if (fixtureToEdit.value.homePath) {
    fixtureToEdit.value.home = TeamDAO.getByPath(fixtureToEdit.value.homePath)
  }
  if (fixtureToEdit.value.awayPath) {
    fixtureToEdit.value.away = TeamDAO.getByPath(fixtureToEdit.value.awayPath)
  }
  if (fixtureToEdit.value.venuePath) {
    fixtureToEdit.value.venue = VenueDAO.getByPath(fixtureToEdit.value.venuePath)
  }
  // ensure path
  if (!fixtureToEdit.value.path) {
    fixtureToEdit.value = {
      ...fixtureToEdit.value,
      path: `${fixtures.value.path}/fixture/${fixtureToEdit.value.id}`,
    }
  }
  const toSave = toFixtureEntity(fixtureToEdit.value)
  await fixtureDAO.save(toSave)
  void refreshFixtureIndex()
  // update local list
  const idx = fixtureList.value.findIndex((f) => f.id === toSave.id)
  if (idx >= 0) {
    fixtureList.value[idx] = { ...toSave }
  } else {
    fixtureList.value.push({ ...toSave })
  }
  showFixtureDialog.value = false
}

const save = async () => {
  if (fixtures.value) {
    if (summaryText.value) {
      await TextDAO.save(summaryText.value)
      fixtures.value.resultsSummary = TextDAO.getByPath(summaryText.value)
    }
    if (isNew.value) {
      fixtures.value = {
        ...fixtures.value,
        ...newEntityIdentity(
          `season/${seasonId.value}/competition/${competitionId.value}/fixtures`,
        ),
      } as Fixtures
    }
    await FixturesDAO.save(fixtures.value)
    void refreshFixtureIndex()
    back()
  }
}

const regenerateSummary = async () => {
  if (!fixtures.value) return

  regeneratingSummary.value = true
  summarySuccessMessage.value = ''
  summaryErrorMessage.value = ''

  try {
    const response = await axios.post('/rest/maintain/fixtures/results-summary/regenerate', {
      fixtureSetPath: fixtures.value.path,
    })
    if (!isSummaryResponse(response.data)) {
      throw new Error('AI summary response did not include summary text')
    }
    fixtures.value.resultsSummary = TextDAO.getByPath(response.data.resultsSummary)
    fixtures.value.resultsSummaryGeneratedAt = response.data.resultsSummaryGeneratedAt
    fixtures.value.resultsSummaryModel = response.data.resultsSummaryModel
    summaryText.value = {
      ...response.data.resultsSummary,
      text: response.data.resultsSummaryText,
      mimeType: 'text/markdown',
    }
    summarySuccessMessage.value = 'AI summary regenerated'
  } catch {
    summaryErrorMessage.value = 'AI summary regeneration failed'
  } finally {
    regeneratingSummary.value = false
  }
}

const saveSummaryText = async (textEntity: Text) => {
  if (!fixtures.value) return

  summaryText.value = textEntity
  await TextDAO.save(textEntity)
  fixtures.value.resultsSummary = TextDAO.getByPath(textEntity)
  await FixturesDAO.save(fixtures.value)
  summaryErrorMessage.value = ''
  summarySuccessMessage.value = 'AI summary saved'
}

const isSummaryResponse = (
  value: unknown,
): value is {
  resultsSummary: { id: string; path: string }
  resultsSummaryText: string
  resultsSummaryGeneratedAt?: string
  resultsSummaryModel?: string
} =>
  value !== null &&
  typeof value === 'object' &&
  isTextReference((value as { resultsSummary?: unknown }).resultsSummary) &&
  typeof (value as { resultsSummaryText?: unknown }).resultsSummaryText === 'string' &&
  (value as { resultsSummaryText: string }).resultsSummaryText.trim().length > 0

const back = () => {
  router.push(`/season/${seasonId.value}/competition/${competitionId.value}`)
}

const loadSummaryText = async () => {
  if (!fixtures.value?.resultsSummary) {
    summaryText.value = undefined
    return
  }

  summaryText.value = await TextDAO.getData(fixtures.value.resultsSummary)
}

const isTextReference = (value: unknown): value is { id: string; path: string } =>
  value !== null &&
  typeof value === 'object' &&
  typeof (value as { id?: unknown }).id === 'string' &&
  typeof (value as { path?: unknown }).path === 'string'

// duplicate addFixture removed; using dialog-based addFixture defined above

const removeFixture = async (fix: Fixture) => {
  if (confirm('Are you sure?')) {
    await fixtureDAO.remove(fix.path)
    void refreshFixtureIndex()
    fixtureList.value = fixtureList.value.filter((f) => f.id !== fix.id)
  }
}

const refreshFixtureIndex = async () => {
  if (!fixtures.value?.path || fixtures.value.path.endsWith('/fixtures')) return

  try {
    await axios.post('/rest/maintain/fixture-set/fixture-index/upsert', {
      fixtureSetPath: fixtures.value.path,
    })
  } catch {
    // The fixture index is a read model; a failure here should not block editing.
  }
}
</script>


