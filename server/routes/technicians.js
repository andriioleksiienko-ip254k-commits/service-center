import { Router } from 'express'
import { requireRole } from '../middleware.js'
import { readUsers } from '../store.js'

// Л 10: акаунти майстрів для фільтра «Майстер» у списку заявок.
//   GET /api/technicians  майстер -> 200 [{ id, name }] у порядку users.json
export const techniciansRouter = Router()

techniciansRouter.get('/', requireRole('technician'), (req, res) => {
  res.json(readUsers()
    .filter((user) => user.role === 'technician')
    .map((user) => ({ id: user.id, name: user.name })))
})
