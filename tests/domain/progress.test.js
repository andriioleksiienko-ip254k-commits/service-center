import { expect, test } from 'vitest'
import { progressSteps } from '../../src/domain/progress.js'

const states = (status) => progressSteps(status).map((step) => step.state)

test('«Нова» → перший етап «Очікує підтвердження» поточний', () => {
  const steps = progressSteps('new')
  expect(steps[0]).toMatchObject({ label: 'Очікує підтвердження', state: 'current' })
  expect(states('new')).toEqual(['current', 'future', 'future', 'future', 'future', 'future'])
})

test('«Потребує уточнення» — відгалуження від «У роботі», завершення й оплата попереду', () => {
  const steps = progressSteps('needs_clarification')
  expect(states('needs_clarification')).toEqual(['done', 'done', 'done', 'current', 'future', 'future'])
  expect(steps[3]).toMatchObject({ code: 'in_progress', paused: true })
})

test('повернення в роботу знімає позначку паузи', () => {
  expect(progressSteps('in_progress')[3].paused).toBe(false)
})

test('«Оплачена» — фінальний етап; відсутній статус читається як «Нова»', () => {
  expect(progressSteps('paid')[5]).toMatchObject({ state: 'current', final: true })
  expect(states(undefined)).toEqual(states('new'))
})
