export const REQUEST_LIMITS = {
  deviceType: { min: 2, max: 50 },
  brand: { min: 2, max: 50 },
  model: { max: 80 },
  problem: { min: 10, max: 1000 },
  maxCost: { max: 100000 },
}

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

export function serviceIdsOf(input) {
  if (Array.isArray(input?.serviceIds)) return input.serviceIds
  if (typeof input?.serviceId === 'string') return [input.serviceId]
  return []
}

export function estimateTotal(serviceIds, items) {
  return serviceIds.reduce((sum, id) => {
    const item = items.find((entry) => entry.id === id)
    return item ? sum + item.price : sum
  }, 0)
}

function checkLength(value, { min, max }, emptyMessage, rangeMessage) {
  if (value.length === 0) return emptyMessage
  if (value.length < min || value.length > max) return rangeMessage
  return null
}

export function validateRequest(input, items) {
  const errors = {}
  const serviceIds = serviceIdsOf(input)
  const deviceType = text(input.deviceType)
  const brand = text(input.brand)
  const model = text(input.model)
  const problem = text(input.problem)
  const costText = String(input.maxCost ?? '').trim()
  const maxCost = /^\d+$/.test(costText) ? Number(costText) : Number.NaN
  const { deviceType: dt, brand: br, model: md, problem: pr, maxCost: mc } = REQUEST_LIMITS

  const allStrings = serviceIds.every((id) => typeof id === 'string')
  const allKnown = allStrings && serviceIds.every((id) => items.some((item) => item.id === id))
  const unique = new Set(serviceIds).size === serviceIds.length
  if (serviceIds.length === 0) {
    errors.serviceIds = 'Додайте до заявки хоча б одну послугу з каталогу.'
  } else if (!allKnown) {
    errors.serviceIds = 'Заявка містить послугу, якої немає в каталозі.'
  } else if (!unique) {
    errors.serviceIds = 'Кожну послугу можна додати до заявки лише один раз.'
  }
  const minTotal = errors.serviceIds ? 0 : estimateTotal(serviceIds, items)

  const deviceError = checkLength(
    deviceType, dt,
    'Укажіть тип пристрою.',
    `Тип пристрою має містити від ${dt.min} до ${dt.max} символів.`,
  )
  if (deviceError) errors.deviceType = deviceError

  const brandError = checkLength(
    brand, br,
    'Укажіть виробника.',
    `Назва виробника має містити від ${br.min} до ${br.max} символів.`,
  )
  if (brandError) errors.brand = brandError

  if (model.length > md.max) {
    errors.model = `Модель має містити не більше ${md.max} символів.`
  }

  const problemError = checkLength(
    problem, pr,
    'Опишіть несправність.',
    `Опис несправності має містити від ${pr.min} до ${pr.max} символів без крайніх пробілів.`,
  )
  if (problemError) errors.problem = problemError

  if (costText === '') {
    errors.maxCost = 'Укажіть погоджену максимальну вартість.'
  } else if (!Number.isInteger(maxCost) || maxCost < 1 || maxCost > mc.max) {
    errors.maxCost = `Вартість має бути цілим числом гривень від 1 до ${mc.max}.`
  } else if (minTotal > 0 && maxCost < minTotal) {
    errors.maxCost = `Вибрані послуги коштують від ${minTotal} грн: укажіть не менше ${minTotal}.`
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    errors: {},
    value: {
      serviceIds: [...serviceIds],
      deviceType,
      brand,
      model,
      problem,
      maxCost,
    },
  }
}
