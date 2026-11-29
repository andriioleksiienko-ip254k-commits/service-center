export class HttpError extends Error {
  constructor(status, body) {
    super(body?.message ?? 'Помилка запиту')
    this.status = status
    this.body = body
  }
}
