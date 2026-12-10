// Nested router: mounted at /api/connections/:id/messages
// (mergeParams lets it read the :id of the parent route)
let express = require("express")
let router = express.Router({ mergeParams: true })

let { Connection } = require("../models/Connection")
let { requirePermission } = require("../middleware/auth")
let { validate, rules } = require("../middleware/validate")
let { createMessage, listMessages } = require("../services/messages")
let AppError = require("../utils/AppError")

// participants read their own chat; admins can read any chat (moderation)
router.get("/", async (req, res) => {
    let connection = await Connection.findOne({ id: req.params.id })
    let canRead = connection && (connection.hasParticipant(req.user.id) || req.user.role === "admin")
    if (!canRead) {
        throw new AppError(404, "Session not found.")
    }
    res.json(await listMessages(connection.id))
})

// sending usually happens over the socket; this route does the same (handy for Postman)
router.post("/", requirePermission("chat:send"), validate(rules.message), async (req, res) => {
    let connection = await Connection.findOne({ id: req.params.id })
    if (!connection) {
        throw new AppError(404, "Session not found.")
    }
    let message = await createMessage(connection, req.user, req.body.text)
    res.status(201).json(message)
})

module.exports = router
