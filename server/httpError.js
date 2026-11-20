// Л 7: очікувана помилка запиту (400–404, 409, 422). Якщо її кинути всередині
// updateUsers/updateRequests, файл не записується, а обробник помилок
// в index.js надсилає браузеру status і body.
export class HttpError extends Error {
  constructor(status, body) {
    super(body?.message ?? 'Помилка запиту')
    this.status = status
    this.body = body
  }
}
