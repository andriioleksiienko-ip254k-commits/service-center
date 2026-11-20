import { useEffect, useRef, useState } from 'react'
import { AuthContext } from '../context/AuthContext.js'
import { authService } from '../services/authService.js'
import { onUnauthorized } from '../services/sessionEvents.js'

// Л 4: хто відкрив сайт. Під час запуску питаємо authService, хто в сесії:
// Л 4.1 за замовчуванням — localStorage (localAuthService), у режимі api — сервер.
//   status: 'loading' (ще перевіряємо) | 'ready'
//   user: null (гість) | { id, name, email, role: 'customer' | 'technician' }
// Права перевіряє сервер; тут — лише що показувати в інтерфейсі.
export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading')
  const [sessionError, setSessionError] = useState('')
  // Л 8 (дефект B): сервер відповів 401 — сесія завершилася без «Вийти»
  const [sessionExpired, setSessionExpired] = useState(false)

  const userRef = useRef(user)
  useEffect(() => {
    userRef.current = user
  }, [user])

  useEffect(() => onUnauthorized(() => {
    // Повідомлення «Сесія завершилася» лише для того, хто справді був у системі
    if (userRef.current) setSessionExpired(true)
    setUser(null)
  }), [])

  useEffect(() => {
    let active = true
    authService.getCurrentUser()
      .then((current) => {
        if (active) setUser(current)
      })
      .catch((error) => {
        // Сервер недоступний: працюємо як гість і пояснюємо причину
        if (active) setSessionError(error.message)
      })
      .finally(() => {
        if (active) setStatus('ready')
      })
    return () => { active = false }
  }, [])

  async function login(credentials) {
    const current = await authService.login(credentials)
    setUser(current)
    setSessionError('')
    setSessionExpired(false)
    return current
  }

  // Л 4.1: реєстрація лише створює акаунт, увійти потрібно на сторінці входу
  async function register(input) {
    return authService.register(input)
  }

  // Л 6: після збереження профілю ім'я в шапці оновлюється одразу
  async function updateProfile(input) {
    const current = await authService.updateProfile(input)
    setUser(current)
    return current
  }

  async function logout() {
    await authService.logout()
    setUser(null)
  }

  const value = { user, status, sessionError, sessionExpired, login, register, updateProfile, logout }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
