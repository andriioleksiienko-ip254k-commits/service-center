import { findStatus } from '../../data/requestStatuses.js'
import { progressSteps } from '../../domain/progress.js'

export default function RepairProgress({ status, aside = null, history = null }) {
  const steps = progressSteps(status)
  const { clientMessage, tone } = findStatus(status)
  const stateText = { done: 'пройдено', current: 'поточний етап', future: 'ще попереду' }

  return (
    <div className="repair-progress">
      <ol className="progress-steps" aria-label="Прогрес ремонту">
        {steps.map((step, index) => {
          const classes = ['progress-step', step.state]
          if (step.paused) classes.push('paused')
          if (step.final) classes.push('final')
          return (
            <li
              key={step.code}
              className={classes.join(' ')}
              aria-current={step.state === 'current' ? 'step' : undefined}
            >
              <span className="progress-dot" aria-hidden="true">
                {step.state === 'done' || step.final ? '✓' : index + 1}
              </span>
              <span className="progress-label">
                {step.label}
                <span className="visually-hidden"> — {stateText[step.state]}</span>
              </span>
              {step.paused && (
                <span className="progress-branch">
                  <span aria-hidden="true">⚠ </span>Потребує уточнення
                </span>
              )}
            </li>
          )
        })}
      </ol>
      {history}
      <div className="progress-message-row">
        <p className={`progress-message progress-message-${tone}`}>{clientMessage}</p>
        {aside}
      </div>
    </div>
  )
}
