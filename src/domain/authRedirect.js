// Л 4: куди відкрити застосунок після входу або реєстрації.
//   майстер  -> список заявок (або сторінка заявки, з якої його попросили увійти)
//   клієнт   -> адреса, з якої його попросили увійти; інакше чернетка заявки,
//               якщо він уже вибрав послуги; інакше каталог
// from: адреса, яку RequireRole передав у state сторінки входу.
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
