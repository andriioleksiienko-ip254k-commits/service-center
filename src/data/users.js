// Л 4.1: демонстраційні акаунти майстрів для локального режиму.
// Л 6.1: phone — номер для входу (увійти можна за поштою або телефоном).
// Пароль тут не зберігається — лише сіль і SHA-256 від "сіль:пароль"
// (як і для користувачів, що реєструються). Тестові паролі вказано в README.
// Це навчальний захист у межах браузера, а не справжня безпека.
export const demoUsers = [
  {
    id: 'tech-001',
    name: 'Олег Майстренко',
    email: 'master1@fixit.local',
    phone: '+380 67 100 00 01',
    role: 'technician',
    passwordSalt: 'f08b7337a67049da6e911524d9c0d34c',
    passwordHash: '4bb95f4f6edd43068e460b267ec61bb696ca736b4263fc0312a19646e2645e43',
  },
  {
    id: 'tech-002',
    name: 'Ірина Сервісна',
    email: 'master2@fixit.local',
    phone: '+380 67 100 00 02',
    role: 'technician',
    passwordSalt: '7bbe4d0cb990730305323c7b98c7ee1e',
    passwordHash: '07e08b724766e717bec1fb8039fbfce6925fd4fd8c3bd8ef5776961afc8df876',
  },
]
