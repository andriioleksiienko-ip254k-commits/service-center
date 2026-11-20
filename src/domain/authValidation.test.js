import { describe, expect, test } from 'vitest'
import {
  formatPhone,
  matchesLogin,
  normalizeEmail,
  normalizePhone,
  samePhone,
  validateLogin,
  validateProfile,
  validateRegistration,
} from './authValidation.js'

const valid = {
  name: 'Анна',
  email: 'anna@test.ua',
  phone: '067 123 45 67',
  password: 'password1',
  passwordRepeat: 'password1',
}

describe('нормалізація пошти й телефону', () => {
  test('пошта: пробіли прибираються, регістр нижній', () => {
    expect(normalizeEmail('  Anna@Test.UA ')).toBe('anna@test.ua')
    expect(normalizeEmail(undefined)).toBe('')
  })

  test.each([
    ['+380 67 123 45 67', '380671234567'],
    ['380671234567', '380671234567'],
    ['067-123-45-67', '380671234567'],
    ['(067) 123 45 67', '380671234567'],
    ['+38 (067) 123-45-67', '380671234567'],
  ])('телефон «%s» → %s', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected)
  })

  test.each([
    ['', 'порожньо'],
    ['067 12', 'замало цифр'],
    ['+380 67 123 45 6', 'український номер не з 12 цифр'],
    ['067abc4567', 'літери'],
    ['1234567890123456', '16 цифр — більше межі 15'],
  ])('некоректний телефон «%s» (%s) → ""', (input) => {
    expect(normalizePhone(input)).toBe('')
  })

  test('межі довжини для інших країн: 10 і 15 цифр приймаються', () => {
    expect(normalizePhone('+1 234 567 8901')).toBe('12345678901')
    expect(normalizePhone('+123456789012345')).toBe('123456789012345')
  })

  test('формат збереження та порівняння незалежно від запису', () => {
    expect(formatPhone('380671234567')).toBe('+380 67 123 45 67')
    expect(formatPhone('12345678901')).toBe('+12345678901')
    expect(samePhone('067 123 45 67', '+380671234567')).toBe(true)
    expect(samePhone('', '')).toBe(false) // порожні номери не «збігаються»
  })
})

describe('реєстрація: граничні значення', () => {
  test('коректні дані → нормалізоване значення', () => {
    const result = validateRegistration({ ...valid, email: ' ANNA@test.ua ' })
    expect(result.ok).toBe(true)
    expect(result.value).toEqual({
      name: 'Анна',
      email: 'anna@test.ua',
      phone: '+380 67 123 45 67',
      password: 'password1',
    })
  })

  test.each([
    ['А', false], ['Ан', true], ['А'.repeat(60), true], ['А'.repeat(61), false],
  ])('ім’я довжиною %#: «%s…» → ok=%s', (name, ok) => {
    expect(validateRegistration({ ...valid, name }).ok).toBe(ok)
  })

  test.each([
    [7, false], [8, true], [128, true], [129, false],
  ])('пароль із %i символів → ok=%s', (length, ok) => {
    const password = 'p'.repeat(length)
    expect(validateRegistration({ ...valid, password, passwordRepeat: password }).ok).toBe(ok)
  })

  test('порожні поля, різні паролі й погана пошта дають помилки біля полів', () => {
    const empty = validateRegistration({})
    expect(Object.keys(empty.errors).sort()).toEqual(['email', 'name', 'password', 'passwordRepeat', 'phone'])
    expect(validateRegistration({ ...valid, passwordRepeat: 'other-pass' }).errors.passwordRepeat)
      .toBe('Паролі не збігаються.')
    expect(validateRegistration({ ...valid, email: 'anna@test' }).errors.email).toMatch(/формат/)
  })

  test('пароль не обрізається: пробіли — частина пароля', () => {
    const result = validateRegistration({ ...valid, password: ' secret12 ', passwordRepeat: ' secret12 ' })
    expect(result.value.password).toBe(' secret12 ')
  })
})

describe('вхід за поштою або телефоном', () => {
  test('символ @ означає пошту, інакше — телефон', () => {
    expect(validateLogin({ login: 'Anna@Test.ua', password: 'x' }).value)
      .toEqual({ kind: 'email', email: 'anna@test.ua', password: 'x' })
    expect(validateLogin({ login: '067 123 45 67', password: 'x' }).value)
      .toEqual({ kind: 'phone', phone: '380671234567', password: 'x' })
  })

  test('старе поле email теж приймається', () => {
    expect(validateLogin({ email: 'anna@test.ua', password: 'x' }).ok).toBe(true)
  })

  test('порожні або некоректні дані', () => {
    expect(validateLogin({}).errors).toEqual({
      login: 'Укажіть електронну пошту або номер телефону.',
      password: 'Укажіть пароль.',
    })
    expect(validateLogin({ login: 'master1', password: 'x' }).ok).toBe(false)
  })

  test('matchesLogin знаходить акаунт за будь-яким записом номера', () => {
    const user = { email: 'anna@test.ua', phone: '+380 67 123 45 67' }
    expect(matchesLogin(user, validateLogin({ login: '0671234567', password: 'x' }).value)).toBe(true)
    expect(matchesLogin(user, validateLogin({ login: 'ANNA@test.ua', password: 'x' }).value)).toBe(true)
    expect(matchesLogin(user, validateLogin({ login: 'other@test.ua', password: 'x' }).value)).toBe(false)
  })
})

test('профіль: телефон обов’язковий і зберігається у єдиному форматі', () => {
  expect(validateProfile({ name: 'Анна', email: 'anna@test.ua', phone: '' }).errors.phone)
    .toBe('Укажіть номер телефону.')
  expect(validateProfile({ name: 'Анна', email: 'anna@test.ua', phone: '0501112233' }).value.phone)
    .toBe('+380 50 111 22 33')
})
