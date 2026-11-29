import { BRANCH_FROM, BRANCH_STATUS, PROGRESS_STEPS, normalizeStatus } from '../data/requestStatuses.js'

export function progressSteps(status) {
  const code = normalizeStatus(status)
  const isBranch = code === BRANCH_STATUS
  const anchor = isBranch ? BRANCH_FROM : code
  const currentIndex = Math.max(0, PROGRESS_STEPS.findIndex((step) => step.code === anchor))

  return PROGRESS_STEPS.map((step, index) => {
    let state = 'future'
    if (index < currentIndex) state = 'done'
    else if (index === currentIndex) state = 'current'
    return {
      ...step,
      state,
      paused: state === 'current' && isBranch,
      final: state === 'current' && code === 'paid',
    }
  })
}
