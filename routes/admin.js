// Admin only routes: manage users, platform stats, exports, chat moderation.
let express = require("express")
let { Transform, pipeline } = require("stream")
let router = express.Router()

let { User, safeUser } = require("../models/User")
let { Connection } = require("../models/Connection")
let { Message } = require("../models/Message")
let { verifyToken, requireRole, requirePermission } = require("../middleware/auth")
let { validate, rules } = require("../middleware/validate")
let { deleteUploadedFile } = require("../utils/files")
let { readLastLines } = require("../utils/logger")
let presence = require("../socket/presence")
let AppError = require("../utils/AppError")
let events = require("../utils/events")

// Every route below also checks its own permission. This router-wide check is a
// safety net: a new admin route that forgets requirePermission is still admin-only.
router.use(verifyToken, requireRole("admin"))

// ----- users -----

router.get("/users", requirePermission("users:manage"), async (req, res) => {
    let users = await User.find().sort({ createdAt: -1 })
    res.json(users.map((u) => ({ ...safeUser(u), online: presence.isOnline(u.id) })))
})

// suspend / un-suspend: a suspended user is logged out everywhere and cannot log in
router.patch("/users/:id/suspend", requirePermission("users:manage"), validate(rules.suspend), async (req, res) => {
    let user = await User.findOneAndUpdate(
        { id: req.params.id },
        { suspended: req.body.suspended },
        { returnDocument: "after" }
    )
    if (!user) {
        throw new AppError(404, "User not found")
    }

    if (user.suspended) {
        events.emit("user:suspended", user.id)
    }
    events.emit("activity", `Admin ${user.suspended ? "suspended" : "restored"} ${user.name} (${user.role})`)
    res.json(safeUser(user))
})

// delete a user, their uploaded picture/video, their sessions and those sessions' chats
router.delete("/users/:id", requirePermission("users:manage"), async (req, res) => {
    let user = await User.findOne({ id: req.params.id })
    if (!user) {
        throw new AppError(404, "User not found")
    }

    deleteUploadedFile(user.pictureUrl)
    deleteUploadedFile(user.videoUrl)

    let theirSessions = { $or: [{ teacherId: user.id }, { learnerId: user.id }] }
    let sessionIds = (await Connection.find(theirSessions, "id")).map((c) => c.id)

    await Message.deleteMany({ connectionId: { $in: sessionIds } })
    await Connection.deleteMany(theirSessions)
    await User.deleteOne({ id: user.id })

    events.emit("user:deleted", user.id)
    events.emit("activity", `Admin deleted ${user.name} (${user.role})`)
    res.json({ message: "User deleted" })
})

// ----- platform overview -----

router.get("/stats", requirePermission("stats:view"), async (req, res) => {
    let [users, teachers, learners, suspended, sessions, active, pending, ended, messages] = await Promise.all([
        User.countDocuments(),
        User.countDocuments({ role: "teacher" }),
        User.countDocuments({ role: "learner" }),
        User.countDocuments({ suspended: true }),
        Connection.countDocuments({ status: { $in: ["active", "ended"] } }),
        Connection.countDocuments({ status: "active" }),
        Connection.countDocuments({ status: "pending" }),
        Connection.countDocuments({ status: "ended" }),
        Message.countDocuments({ kind: "text" })
    ])

    let onlineNow = presence.onlineIds().filter((id) => id !== req.user.id).length
    res.json({ users, teachers, learners, suspended, sessions, active, pending, ended, messages, onlineNow })
})

// ----- CSV export of every session, streamed straight from MongoDB to the browser -----

function csvCell(value) {
    let text = value === null || value === undefined ? "" : String(value)
    if (value instanceof Date) text = value.toISOString()
    // stop spreadsheet apps from running "=..." as a formula
    if (/^[=+\-@]/.test(text)) text = "'" + text
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

router.get("/export/sessions.csv", requirePermission("stats:view"), (req, res, next) => {
    let columns = ["id", "teacherName", "learnerName", "skill", "status", "requestedAt", "startedAt", "endedAt"]

    let toCsvLine = new Transform({
        writableObjectMode: true,
        transform(connection, encoding, callback) {
            callback(null, columns.map((c) => csvCell(connection[c])).join(",") + "\n")
        }
    })

    res.setHeader("Content-Type", "text/csv; charset=utf-8")
    res.setHeader("Content-Disposition", 'attachment; filename="skillswap-sessions.csv"')
    res.write(columns.join(",") + "\n")

    // a Mongoose cursor is a readable stream: rows are sent one by one, never all in memory
    pipeline(Connection.find().sort({ requestedAt: -1 }).cursor(), toCsvLine, res, (err) => {
        if (err && !res.headersSent) next(err)
        else if (err) console.error("CSV export failed:", err.message)
    })
})

// ----- activity log (written by utils/logger.js) -----

router.get("/activity", requirePermission("stats:view"), async (req, res) => {
    res.json(await readLastLines(100))
})

// ----- chat moderation: hide a message from everyone -----

router.delete("/messages/:messageId", requirePermission("chat:moderate"), async (req, res) => {
    let message = await Message.findOneAndUpdate(
        { id: req.params.messageId },
        { removed: true },
        { returnDocument: "after" }
    )
    if (!message) {
        throw new AppError(404, "Message not found")
    }

    events.emit("message:removed", message.toJSON())
    events.emit("activity", `Admin removed a chat message in session ${message.connectionId}`)
    res.json(message)
})

module.exports = router
