import { useEffect, useRef, useState } from 'react'
import { AuthContext } from '../context/AuthContext.js'
import { authService } from '../services/authService.js'
import { onUnauthorized } from '../services/sessionEvents.js'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading')
  const [sessionError, setSessionError] = useState('')
  const [sessionExpired, setSessionExpired] = useState(false)

  const userRef = useRef(user)
  useEffect(() => {
    userRef.current = user
  }, [user])

  useEffect(() => onUnauthorized(() => {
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

  async function register(input) {
    return authService.register(input)
  }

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
