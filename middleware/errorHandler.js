// Error handling middleware: every thrown error ends up here and becomes a JSON answer.
let mongoose = require("mongoose")
let multer = require("multer")
let AppError = require("../utils/AppError")

// unknown /api address -> JSON error instead of an html page
function apiNotFound(req, res) {
    res.status(404).json({ message: "Route not found" })
}

// Express knows this is an error handler because it has 4 parameters
function errorHandler(err, req, res, next) {
    if (err instanceof AppError) {
        return res.status(err.status).json({ message: err.message, ...err.extra })
    }

    // Mongoose schema validation (required, maxlength, enum, match ...)
    if (err instanceof mongoose.Error.ValidationError) {
        let first = Object.values(err.errors)[0]
        return res.status(400).json({ message: first ? first.message : "Invalid data." })
    }
    if (err instanceof mongoose.Error.CastError) {
        return res.status(400).json({ message: "Invalid value for " + err.path + "." })
    }
    // unique index broken, e.g. the same email + role registered twice at the same moment
    if (err.code === 11000) {
        return res.status(400).json({ message: "This already exists." })
    }
    if (err instanceof multer.MulterError) {
        let message = err.code === "LIMIT_FILE_SIZE" ? "File is too big." : err.message
        return res.status(400).json({ message: message })
    }
    // broken JSON body sent by the client
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ message: "The request body is not valid JSON." })
    }
    if (err.type === "entity.too.large") {
        return res.status(413).json({ message: "The request is too large." })
    }

    // anything else is a bug: log it, but don't show the details to the user
    console.error(err)
    res.status(500).json({ message: "Something went wrong on the server." })
}

module.exports = { apiNotFound, errorHandler }
