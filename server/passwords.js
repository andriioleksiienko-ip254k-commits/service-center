import crypto from 'node:crypto'
import { promisify } from 'node:util'

// Л 4: хешування паролів вбудованим модулем crypto (scrypt).
// Зберігаємо рядок "сіль:хеш", сам пароль ніде не записується.
const scrypt = promisify(crypto.scrypt)
const KEY_LENGTH = 64

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = await scrypt(password, salt, KEY_LENGTH)
  return `${salt}:${hash.toString('hex')}`
}

export async function verifyPassword(password, stored) {
  const [salt, hashHex] = String(stored).split(':')
  if (!salt || !hashHex) return false
  const expected = Buffer.from(hashHex, 'hex')
  const actual = await scrypt(password, salt, KEY_LENGTH)
  // Порівняння за сталий час: не підказує, скільки символів збіглося
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
}
