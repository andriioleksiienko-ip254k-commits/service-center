export function pathAfterLogin(user, from, hasSelection) {
  const target = typeof from === 'string' && from.startsWith('/') ? from : ''

  if (user.role === 'technician') {
    return target.startsWith('/requests') ? target : '/requests'
  }

  const allowedForCustomer = target !== ''
    && !target.startsWith('/requests')
    && !target.startsWith('/login')
    && !target.startsWith('/register')
  if (allowedForCustomer) return target
  if (hasSelection) return '/repair-request'
  return '/services'
}
