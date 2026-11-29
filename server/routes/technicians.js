import { Router } from 'express'
import { requireRole } from '../middleware.js'
import { readUsers } from '../store.js'

export const techniciansRouter = Router()

techniciansRouter.get('/', requireRole('technician'), (req, res) => {
  res.json(readUsers()
    .filter((user) => user.role === 'technician')
    .map((user) => ({ id: user.id, name: user.name })))
})
