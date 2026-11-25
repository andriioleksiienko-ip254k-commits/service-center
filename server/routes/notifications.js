import { Router } from 'express'
import { chatSummary } from '../../src/domain/chat.js'
import { normalizeStatus } from '../../src/data/requestStatuses.js'
import { requireRole } from '../middleware.js'
import { readRequests } from '../store.js'

// Л 9: сповіщення про непрочитані повідомлення поточного користувача.
//   GET /api/notifications -> 200 { items: [{ requestId, status, unread, lastUnreadAt, excerpt }], unreadTotal }
// Клієнт бачить лише власні заявки, майстер — усі заявки свого розділу.
// Ті самі дані використовують дзвіночок і червоні кружечки на кнопках «Чат».
export const notificationsRouter = Router()

notificationsRouter.get('/', requireRole('customer', 'technician'), (req, res) => {
  const visible = readRequests().filter((record) => (
    req.user.role === 'technician' || record.customerId === req.user.id
  ))
  const items = visible
    .map((record) => ({ record, chat: chatSummary(record, req.user) }))
    .filter(({ chat }) => chat.unread > 0)
    .sort((a, b) => b.chat.lastUnreadAt.localeCompare(a.chat.lastUnreadAt))
    .map(({ record, chat }) => ({
      requestId: record.id,
      status: normalizeStatus(record.status),
      unread: chat.unread,
      lastUnreadAt: chat.lastUnreadAt,
      excerpt: chat.lastUnreadText,
    }))
  res.json({ items, unreadTotal: items.reduce((sum, item) => sum + item.unread, 0) })
})
