import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Л 4: налаштування сервера з локальної конфігурації (server/.env).
// Файл .env не потрапляє в репозиторій; зразок — server/.env.example.
// Л 7.1: файл читає сам сервер (process.loadEnvFile, Node ≥ 20.12), тож запуск
// не залежить від прапорців Node, а в консолі видно, звідки взято налаштування.
const serverDir = path.dirname(fileURLToPath(import.meta.url))
export const ENV_FILE = path.join(serverDir, '.env')

if (fs.existsSync(ENV_FILE)) {
  process.loadEnvFile(ENV_FILE)
  console.log(`[config] Налаштування прочитано з ${ENV_FILE}`)
} else {
  console.warn(`[config] Файл ${ENV_FILE} не знайдено — майстрів не буде створено.`)
  // Часті причини: відредаговано лише зразок або Windows дописав приховане розширення .txt
  if (fs.existsSync(`${ENV_FILE}.txt`)) {
    console.warn('[config] Знайдено server/.env.txt: перейменуйте його на server/.env (без .txt).')
  } else if (fs.existsSync(path.join(serverDir, '.env.example'))) {
    console.warn('[config] Скопіюйте server/.env.example у server/.env і впишіть паролі в server/.env.')
  }
}

export const PORT = Number(process.env.PORT) || 3001

// Без SESSION_SECRET сервер працює з випадковим ключем:
// після перезапуску всі сесії завершуються.
export const SESSION_SECRET = process.env.SESSION_SECRET
  || crypto.randomBytes(32).toString('hex')

if (!process.env.SESSION_SECRET) {
  console.warn('[config] SESSION_SECRET не задано: використано тимчасовий ключ.')
}

// Демонстраційні майстри: TECHNICIAN_1_*, TECHNICIAN_2_*
export const technicianAccounts = [1, 2]
  .map((n) => ({
    name: process.env[`TECHNICIAN_${n}_NAME`] ?? '',
    email: process.env[`TECHNICIAN_${n}_EMAIL`] ?? '',
    phone: process.env[`TECHNICIAN_${n}_PHONE`] ?? '',
    password: process.env[`TECHNICIAN_${n}_PASSWORD`] ?? '',
  }))
  .filter((account) => {
    const complete = account.name && account.email && account.password
    if (!complete && (account.name || account.email || account.password)) {
      console.warn('[config] Акаунт майстра заповнено не повністю, його пропущено.')
    }
    if (complete && account.password.length < 8) {
      console.warn(`[config] Пароль майстра ${account.email} коротший за 8 символів, акаунт пропущено.`)
      return false
    }
    return complete
  })
