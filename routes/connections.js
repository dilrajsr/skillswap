// Sessions ("connections") between one Learner and one Teacher.
// Both learners and teachers can initiate requests, propose/agree on date & time,
// choose video or audio calls, and collaborate in shared study notes.
let express = require("express")
let router = express.Router()

let { User } = require("../models/User")
let { Connection, PUBLIC_PERSON } = require("../models/Connection")
let { Message } = require("../models/Message")
let { verifyToken, requirePermission } = require("../middleware/auth")
let { validate, rules } = require("../middleware/validate")
let { COINS } = require("../config/permissions")
let AppError = require("../utils/AppError")
let events = require("../utils/events")

// every route here needs a login
router.use(verifyToken)

let withPeople = [
    { path: "teacher", select: PUBLIC_PERSON },
    { path: "learner", select: PUBLIC_PERSON }
]

function parseScheduledDate(raw) {
    if (!raw) return null
    let d = new Date(raw)
    if (Number.isNaN(d.getTime())) throw new AppError(400, "Please choose a valid date and time.")
    return d
}

// teacher and learner see their own sessions, admin sees all of them
router.get("/", async (req, res) => {
    let user = req.user
    let filter = {}
    if (user.role === "teacher") filter = { teacherId: user.id }
    if (user.role === "learner") filter = { learnerId: user.id }

    let list = await Connection.find(filter).sort({ requestedAt: -1 }).populate(withPeople)
    res.json(list)
})

// finds a session the logged in user may look at (a participant, or an admin)
async function findVisibleConnection(req) {
    let connection = await Connection.findOne({ id: req.params.id }).populate(withPeople)
    let canSee = connection && (connection.hasParticipant(req.user.id) || req.user.role === "admin")
    if (!canSee) {
        throw new AppError(404, "Session not found.")
    }
    return connection
}

router.get("/:id", async (req, res) => {
    res.json(await findVisibleConnection(req))
})

// either a learner (tutorId) or a teacher (learnerId) sends a session request with optional date/time & call mode
router.post("/", requirePermission("session:request"), validate(rules.connectionRequest), async (req, res) => {
    let me = req.user
    let skill = req.body.skill
    let tutor
    let learner

    if (me.role === "learner") {
        learner = me
        tutor = await User.findOne({ id: req.body.tutorId, role: "teacher", suspended: { $ne: true } })
        if (!tutor) throw new AppError(404, "Tutor not found.")
        if (!tutor.teachSkills.includes(skill)) {
            throw new AppError(400, "This tutor does not teach that skill.")
        }
    } else if (me.role === "teacher") {
        tutor = me
        learner = await User.findOne({ id: req.body.learnerId, role: "learner", suspended: { $ne: true } })
        if (!learner) throw new AppError(404, "Student not found.")
        if (!tutor.teachSkills.includes(skill) && !learner.learnSkills.includes(skill)) {
            throw new AppError(400, "Pick a skill you teach or one the student wants to learn.")
        }
    } else {
        throw new AppError(403, "Only learners and teachers can arrange sessions.")
    }

    let existingPair = await Connection.exists({
        teacherId: tutor.id,
        learnerId: learner.id,
        status: { $in: ["active", "pending"] }
    })
    if (existingPair) {
        throw new AppError(400, "You already have an active or pending session with this person.", { busy: true })
    }

    // already checked by rules.connectionRequest (middleware/validate.js);
    // a field that was left out gets the default from the schema (45 min, video)
    let { scheduledFor, durationMinutes, callMode, agenda } = req.body

    let newConnection = await Connection.create({
        teacherId: tutor.id,
        teacherName: tutor.name,
        learnerId: learner.id,
        learnerName: learner.name,
        initiatedBy: me.role,
        skill,
        scheduledFor: parseScheduledDate(scheduledFor),
        durationMinutes,
        callMode,
        scheduleUpdatedBy: me.id,
        agenda: agenda || ""
    })

    events.emit("connection:changed", newConnection, "requested", me.id)
    events.emit("activity", `${me.name} proposed a ${skill} session (${newConnection.callMode}) with ${me.role === "learner" ? tutor.name : learner.name}`)
    res.status(201).json(newConnection)
})

// changes the status only if it is still `from` (atomic, so two clicks can't both win)
async function moveStatus(filter, from, to, extra) {
    return Connection.findOneAndUpdate(
        { ...filter, status: from },
        { status: to, ...extra },
        { returnDocument: "after" }
    )
}

async function failIfNotWaiting(filter) {
    let exists = await Connection.exists(filter)
    if (!exists) throw new AppError(404, "Request not found.")
    throw new AppError(400, "This request is not waiting any more.")
}

// propose / counter-propose a date, time, duration, or call mode
router.patch("/:id/schedule", validate(rules.scheduleUpdate), async (req, res) => {
    let existing = await Connection.findOne({ id: req.params.id })
    if (!existing) throw new AppError(404, "Session not found.")
    if (!existing.hasParticipant(req.user.id)) {
        throw new AppError(403, "This is not your session.")
    }
    if (!["pending", "active"].includes(existing.status)) {
        throw new AppError(400, "Only pending or active sessions can be rescheduled.")
    }

    let update = {}
    if (req.body.scheduledFor !== undefined) {
        update.scheduledFor = parseScheduledDate(req.body.scheduledFor)
    }
    if (req.body.durationMinutes !== undefined) {
        update.durationMinutes = req.body.durationMinutes
    }
    if (req.body.callMode !== undefined) {
        update.callMode = req.body.callMode
    }
    if (req.body.agenda !== undefined) {
        update.agenda = req.body.agenda || "" // trimmed by the validator; null clears it
    }

    // a new proposal: now it is the other person's turn to agree
    if (existing.status === "pending") {
        update.scheduleUpdatedBy = req.user.id
    }

    let updated = await Connection.findOneAndUpdate(
        { id: existing.id },
        update,
        { returnDocument: "after" }
    ).populate(withPeople)

    events.emit("connection:changed", updated, "rescheduled", req.user.id)
    events.emit("activity", `${req.user.name} updated the schedule for ${updated.skill}`)
    res.json(updated)
})

// the person reviewing the latest schedule proposal agrees -> both are connected, the study room opens
router.post("/:id/accept", requirePermission("session:respond"), async (req, res) => {
    let existing = await Connection.findOne({ id: req.params.id })
    if (!existing) throw new AppError(404, "Request not found.")
    if (!existing.hasParticipant(req.user.id)) {
        throw new AppError(403, "This is not your session.")
    }

    if (!existing.isTurnOf(req.user)) {
        throw new AppError(400, "Waiting for the other person to agree to your proposal.")
    }

    let someoneBusy = await Connection.exists({
        id: { $ne: existing.id },
        status: "active",
        $or: [
            { teacherId: existing.teacherId },
            { learnerId: existing.teacherId },
            { teacherId: existing.learnerId },
            { learnerId: existing.learnerId }
        ]
    })
    if (someoneBusy) {
        throw new AppError(400, "One of you is already in an active study room. End that session first.")
    }

    let connection = await moveStatus({ id: existing.id }, "pending", "active", { startedAt: new Date() })
    if (!connection) await failIfNotWaiting({ id: existing.id })

    events.emit("connection:changed", connection, "accepted", req.user.id)
    events.emit("activity", `${req.user.name} agreed to ${connection.skill} (${connection.callMode})`)
    res.json(connection)
})

// recipient declines the request or counter-proposal
router.post("/:id/reject", requirePermission("session:respond"), async (req, res) => {
    let existing = await Connection.findOne({ id: req.params.id })
    if (!existing) throw new AppError(404, "Request not found.")
    if (!existing.hasParticipant(req.user.id)) {
        throw new AppError(403, "This is not your session.")
    }

    if (!existing.isTurnOf(req.user)) {
        throw new AppError(400, "Use cancel to withdraw your own request.")
    }

    let connection = await moveStatus({ id: existing.id }, "pending", "rejected")
    if (!connection) await failIfNotWaiting({ id: existing.id })

    events.emit("connection:changed", connection, "rejected", req.user.id)
    res.json(connection)
})

// initiator withdraws a request that is still waiting
router.post("/:id/cancel", requirePermission("session:cancel"), async (req, res) => {
    let existing = await Connection.findOne({ id: req.params.id })
    if (!existing) throw new AppError(404, "Request not found.")
    if (!existing.hasParticipant(req.user.id)) {
        throw new AppError(403, "This is not your session.")
    }
    if (existing.initiatedBy !== req.user.role) {
        throw new AppError(403, "Only the person who sent this request can cancel it.")
    }

    let connection = await moveStatus({ id: existing.id }, "pending", "cancelled")
    if (!connection) await failIfNotWaiting({ id: existing.id })

    events.emit("connection:changed", connection, "cancelled", req.user.id)
    res.json(connection)
})

// save shared study notes for the session and broadcast live to the partner
router.put("/:id/notes", validate(rules.notesUpdate), async (req, res) => {
    let existing = await Connection.findOne({ id: req.params.id })
    if (!existing) throw new AppError(404, "Session not found.")
    if (!existing.hasParticipant(req.user.id)) {
        throw new AppError(403, "Only participants can edit session notes.")
    }
    if (!["active", "ended"].includes(existing.status)) {
        throw new AppError(400, "Notes open once the session is active.")
    }

    existing.sharedNotes = req.body.notes
    await existing.save()

    events.emit("notes:updated", {
        connectionId: existing.id,
        notes: existing.sharedNotes,
        updatedBy: req.user.id,
        updatedByName: req.user.name
    })
    res.json({ sharedNotes: existing.sharedNotes })
})

// either person in the session can end it, both get their coins
router.post("/:id/end", requirePermission("session:end"), async (req, res) => {
    let existing = await Connection.findOne({ id: req.params.id })
    if (!existing) {
        throw new AppError(404, "Session not found.")
    }
    if (!existing.hasParticipant(req.user.id)) {
        throw new AppError(403, "This is not your session.")
    }

    let connection = await moveStatus({ id: existing.id }, "active", "ended", { endedAt: new Date() })
    if (!connection) {
        throw new AppError(400, "This session is not active.")
    }

    let today = new Date().toLocaleDateString()
    await User.updateOne({ id: connection.teacherId }, {
        $inc: { coins: COINS.teaching },
        $push: { coinHistory: { desc: `Taught ${connection.skill} to ${connection.learnerName}`, amount: COINS.teaching, date: today } }
    })
    await User.updateOne({ id: connection.learnerId }, {
        $inc: { coins: COINS.attending },
        $push: { coinHistory: { desc: `Attended ${connection.skill} session with ${connection.teacherName}`, amount: COINS.attending, date: today } }
    })

    events.emit("connection:changed", connection, "ended", req.user.id)
    events.emit("activity", `Session ended: ${connection.teacherName} / ${connection.learnerName} (${connection.skill})`)

    let earned = req.user.role === "teacher" ? COINS.teaching : COINS.attending
    res.json({ connection, earned })
})

// admin only: delete a session / request and its chat from the history
router.delete("/:id", requirePermission("session:delete"), async (req, res) => {
    let deleted = await Connection.findOneAndDelete({ id: req.params.id })
    if (!deleted) {
        throw new AppError(404, "Session not found.")
    }
    await Message.deleteMany({ connectionId: deleted.id })

    events.emit("connection:changed", deleted, "deleted", req.user.id)
    events.emit("activity", `Admin deleted session ${deleted.teacherName} / ${deleted.learnerName}`)
    res.json({ message: "Session deleted" })
})

// ----- chat history of one session (nested route: /api/connections/:id/messages) -----
router.use("/:id/messages", require("./messages"))

module.exports = router
