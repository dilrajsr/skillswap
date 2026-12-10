// An error that already knows which HTTP status it should become.
// Throw it anywhere in a route: Express 5 passes it to the error handler.
class AppError extends Error {
    constructor(status, message, extra) {
        super(message)
        this.status = status
        this.extra = extra
    }
}

module.exports = AppError
