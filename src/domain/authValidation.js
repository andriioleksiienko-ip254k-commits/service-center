// Л 4: правила форм реєстрації та входу. Однакові для браузера й сервера
// (server/routes/auth.js), тому повідомлення про помилки збігаються.
// Функції чисті: повертають { ok, errors, value }.
// Л 6.1: телефон обов'язковий під час реєстрації й у профілі;
// увійти можна за поштою або за номером телефону.

// Одне повідомлення і для невідомої пошти/телефону, і для хибного пароля
// (спільне для локального режиму й сервера)
export const LOGIN_ERROR_MESSAGE = 'Неправильна електронна пошта, телефон або пароль'

export const AUTH_LIMITS = {
  name: { min: 2, max: 60 },
  password: { min: 8, max: 128 },
}

// Проста перевірка формату: щось@щось.домен, без пробілів
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Дозволені символи номера: цифри, пробіли, +, -, дужки
const PHONE_CHARS = /^\+?[\d\s()-]+$/

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

// Пошту порівнюємо без урахування регістру
export function normalizeEmail(value) {
  return text(value).toLowerCase()
}

// Л 6.1: номер телефону зводимо до цифр із кодом країни, щоб різні
// записи того самого номера збігалися:
//   '+380 67 123 45 67', '380671234567', '067-123-45-67' -> '380671234567'
// Некоректний номер -> ''.
export function normalizePhone(value) {
  const raw = text(value)
  if (raw === '' || !PHONE_CHARS.test(raw)) return ''
  let digits = raw.replace(/\D/g, '')
  // Український номер без коду країни: 0XX XXX XX XX
  if (digits.length === 10 && digits.startsWith('0')) digits = `38${digits}`
  // Український номер із кодом країни має рівно 12 цифр
  if (digits.startsWith('380') && digits.length !== 12) return ''
  if (digits.length < 10 || digits.length > 15) return ''
  return digits
}

// Як показувати збережений номер: '+380 67 123 45 67' (інші країни — '+цифри')
export function formatPhone(digits) {
  if (!digits) return ''
  if (digits.length === 12 && digits.startsWith('380')) {
    const d = digits
    return `+${d.slice(0, 3)} ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}`
  }
  return `+${digits}`
}

// Порівняння номерів незалежно від формату запису
export function samePhone(a, b) {
  const left = normalizePhone(a)
  return left !== '' && left === normalizePhone(b)
}

function checkName(name, errors) {
  const { name: nm } = AUTH_LIMITS
  if (name === '') errors.name = 'Укажіть ім’я.'
  else if (name.length < nm.min || name.length > nm.max) {
    errors.name = `Ім’я має містити від ${nm.min} до ${nm.max} символів.`
  }
}

function checkEmail(email, errors) {
  if (email === '') errors.email = 'Укажіть електронну пошту.'
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'Перевірте формат пошти, наприклад name@example.com.'
}

// Повертає номер у форматі для збереження ('+380 67 123 45 67') або '' з помилкою
function checkPhone(value, errors) {
  if (text(value) === '') {
    errors.phone = 'Укажіть номер телефону.'
    return ''
  }
  const digits = normalizePhone(value)
  if (digits === '') {
    errors.phone = 'Перевірте номер, наприклад +380 67 123 45 67 або 067 123 45 67.'
    return ''
  }
  return formatPhone(digits)
}

export function validateRegistration(input) {
  const errors = {}
  const name = text(input?.name)
  const email = normalizeEmail(input?.email)
  // Пароль не обрізаємо: пробіли можуть бути його частиною
  const password = typeof input?.password === 'string' ? input.password : ''
  const passwordRepeat = typeof input?.passwordRepeat === 'string' ? input.passwordRepeat : ''
  const { password: pw } = AUTH_LIMITS

  checkName(name, errors)
  checkEmail(email, errors)
  const phone = checkPhone(input?.phone, errors)

  if (password === '') errors.password = 'Придумайте пароль.'
  else if (password.length < pw.min || password.length > pw.max) {
    errors.password = `Пароль має містити від ${pw.min} до ${pw.max} символів.`
  }

  if (passwordRepeat === '') errors.passwordRepeat = 'Повторіть пароль.'
  else if (password !== passwordRepeat) errors.passwordRepeat = 'Паролі не збігаються.'

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, errors: {}, value: { name, email, phone, password } }
}

// Л 6: особисті дані в профілі клієнта (ім'я, пошта для входу, телефон).
// Л 6.1: телефон теж використовується для входу, тому він обов'язковий.
export function validateProfile(input) {
  const errors = {}
  const name = text(input?.name)
  const email = normalizeEmail(input?.email)

  checkName(name, errors)
  checkEmail(email, errors)
  const phone = checkPhone(input?.phone, errors)

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, errors: {}, value: { name, email, phone } }
}

// Л 6.1: одне поле «Електронна пошта або телефон».
// Із символом @ — пошта, інакше — номер телефону.
//   value: { kind: 'email', email, password } | { kind: 'phone', phone (лише цифри), password }
// Для сумісності приймається й старе поле email.
export function validateLogin(input) {
  const errors = {}
  const login = text(input?.login ?? input?.email)
  const password = typeof input?.password === 'string' ? input.password : ''
  let value = null

  if (login === '') {
    errors.login = 'Укажіть електронну пошту або номер телефону.'
  } else if (login.includes('@')) {
    const email = normalizeEmail(login)
    if (EMAIL_PATTERN.test(email)) value = { kind: 'email', email }
    else errors.login = 'Перевірте формат пошти, наприклад name@example.com.'
  } else {
    const phone = normalizePhone(login)
    if (phone !== '') value = { kind: 'phone', phone }
    else errors.login = 'Перевірте номер, наприклад +380 67 123 45 67 або 067 123 45 67.'
  }

  if (password === '') errors.password = 'Укажіть пароль.'

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, errors: {}, value: { ...value, password } }
}

// Чи підходить акаунт під дані входу (пошта або телефон у будь-якому форматі)
export function matchesLogin(user, loginValue) {
  if (loginValue.kind === 'email') return user.email === loginValue.email
  return normalizePhone(user.phone) === loginValue.phone
}
