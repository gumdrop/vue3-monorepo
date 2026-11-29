import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import FixtureQuizSessionDialog from '../FixtureQuizSessionDialog.vue'
import { maintenanceComponentStubs } from '@/maintain/__tests__/componentStubs'

const mocks = vi.hoisted(() => ({
  loadQuizSession: vi.fn(),
}))

vi.mock('@/services/QuizMasterSession', () => ({
  loadQuizSession: mocks.loadQuizSession,
}))

const qlMarkdownStub = defineComponent({
  props: {
    text: String,
  },
  setup(props) {
    return () => h('div', { 'data-test': 'report-text' }, props.text)
  },
})

const FIXTURE_PATH =
  'season/season-1/competition/competition-1/fixtures/fixture-set-1/fixture/fixture-1'

const session = () => ({
  fixturePath: FIXTURE_PATH,
  homeIsAFirstHalf: true,
  homePlayers: ['Alice', 'Bob'],
  awayPlayers: ['Cara', 'Dan'],
  outcomes: { '0:0': 'correct', '0:1': 'bonus' },
  spares: { '0:1': { number: '1B', question: 'Spare question', answer: 'Spare answer' } },
  spareCursor: 1,
  jokers: { '2': { home: 'History', away: 'Science' } },
  categoryAssignments: {
    '2': { home: { History: 'Alice' }, away: { Science: 'Cara' } },
  },
  beerRoundScore: { home: 5, away: 3 },
  score: { home: 12, away: 10 },
  history: [{ score: { home: 6, away: 5 }, key: '0:0' }],
  step: 2,
  matchPosition: { roundIndex: 2, questionIndex: 1, phase: 'rounds' },
  tieBreakMarks: { '0:0': { home: true, away: false } },
  tieBreakSectionIndex: 1,
  tieBreakCoinToss: { awayCall: 'heads', toss: 'heads' },
  report: { text: 'Generated report', model: 'deepseek-chat' },
  updatedAt: '2026-01-01T20:30:00.000Z',
})

const mountDialog = (modelValue = false) =>
  mount(FixtureQuizSessionDialog, {
    props: {
      modelValue,
      fixturePath: FIXTURE_PATH,
      fixtureLabel: 'alpha vs bravo',
    },
    global: {
      stubs: {
        ...maintenanceComponentStubs,
        QlMarkdown: qlMarkdownStub,
      },
    },
  })

describe('FixtureQuizSessionDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.loadQuizSession.mockResolvedValue(undefined)
  })

  it('does not load the session until the dialog is opened', () => {
    mountDialog(false)

    expect(mocks.loadQuizSession).not.toHaveBeenCalled()
  })

  it('loads the session when opened and shows the loading state', async () => {
    let resolveLoad: (value?: unknown) => void = () => {}
    mocks.loadQuizSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLoad = resolve
        }),
    )

    const wrapper = mountDialog(true)

    expect(mocks.loadQuizSession).toHaveBeenCalledWith(FIXTURE_PATH)
    expect(wrapper.text()).toContain('Loading quizmaster session…')

    resolveLoad(undefined)
    await flushPromises()
  })

  it('shows a message when no session has been saved', async () => {
    const wrapper = mountDialog(true)
    await flushPromises()

    expect(wrapper.text()).toContain('No quizmaster session has been saved for this fixture.')
  })

  it('shows an error when the session cannot be loaded', async () => {
    mocks.loadQuizSession.mockRejectedValue(new Error('boom'))

    const wrapper = mountDialog(true)
    await flushPromises()

    expect(wrapper.text()).toContain('Could not load quizmaster session')
  })

  it('renders the persisted session data in a readable form', async () => {
    mocks.loadQuizSession.mockResolvedValue(session())

    const wrapper = mountDialog(true)
    await flushPromises()

    const text = wrapper.get('[data-test="quiz-session-details"]').text()
    expect(text).toContain('Match state')
    expect(text).toContain('12 – 10')
    expect(text).toContain('5 – 3')
    expect(text).toContain('Home plays A first half')
    expect(text).toContain('Yes')
    expect(text).toContain('Alice, Bob')
    expect(text).toContain('Outcomes')
    expect(text).toContain('Round 1, Question 1')
    expect(text).toContain('Round 1, Question 2')
    expect(text).toContain('correct')
    expect(text).toContain('bonus')
    expect(text).toContain('Spares')
    expect(text).toContain('1B')
    expect(text).toContain('Spare question')
    expect(text).toContain('Spare answer')
    expect(text).toContain('Jokers')
    expect(text).toContain('Round 3')
    expect(text).toContain('History')
    expect(text).toContain('Category assignments')
    expect(text).toContain('Tie-break')
    expect(text).toContain('heads')
    expect(text).toContain('Correct')
    expect(text).toContain('Incorrect')
    expect(text).toContain('Undo history')
    expect(text).toContain('6 – 5')
    expect(wrapper.get('[data-test="report-text"]').text()).toBe('Generated report')
  })

  it('closes when the close button is clicked', async () => {
    const wrapper = mountDialog(true)
    await flushPromises()

    const closeButton = wrapper.findAll('button').find((button) => button.text().includes('Close'))
    expect(closeButton).toBeDefined()
    await closeButton!.trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })
})
