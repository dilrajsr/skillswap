// A "connection" is one session between one Learner and one Teacher.
// status: "pending"   - request / schedule proposal waiting for agreement
//         "active"    - both agreed, the study room is open (video/audio call + chat + shared notes)
//         "rejected"  - declined
//         "cancelled" - withdrawn by the person who sent it
//         "ended"     - session finished, coins were given
let mongoose = require("mongoose")
let crypto = require("crypto")

let STATUSES = ["pending", "active", "rejected", "cancelled", "ended"]
let CALL_MODES = ["video", "audio"]

let connectionSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    teacherId: { type: String, required: true, index: true },
    teacherName: { type: String, required: true },
    learnerId: { type: String, required: true, index: true },
    learnerName: { type: String, required: true },
    initiatedBy: { type: String, enum: ["learner", "teacher"], default: "learner" },
    skill: { type: String, required: [true, "Please choose a skill first."], trim: true },
    status: { type: String, enum: STATUSES, default: "pending" },
    scheduledFor: { type: Date, default: null },
    durationMinutes: { type: Number, enum: [30, 45, 60], default: 45 },
    callMode: { type: String, enum: CALL_MODES, default: "video" },
    // id of the person who made the latest date / time / format proposal
    scheduleUpdatedBy: { type: String, default: "" },
    agenda: { type: String, default: "", trim: true, maxlength: 300 },
    sharedNotes: { type: String, default: "", maxlength: 10000 },
    requestedAt: { type: Date, default: Date.now },
    startedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null }
}, {
    toJSON: {
        virtuals: true,
        transform: (doc, ret) => {
            delete ret._id
            delete ret.__v
            return ret
        }
    }
})

// "virtual populate": teacher / learner are filled in from the users collection
// by matching our own string ids (Connection.find().populate("teacher"))
connectionSchema.virtual("teacher", {
    ref: "User",
    localField: "teacherId",
    foreignField: "id",
    justOne: true,
})
connectionSchema.virtual("learner", {
    ref: "User",
    localField: "learnerId",
    foreignField: "id",
    justOne: true,
})

connectionSchema.methods.hasParticipant = function (userId) {
    return this.teacherId === userId || this.learnerId === userId
}

connectionSchema.methods.otherParticipantId = function (userId) {
    return this.teacherId === userId ? this.learnerId : this.teacherId
}

// A pending request waits for the person who did NOT make the latest proposal.
// The React app has the same rule (isMyTurn in client/src/utils/format.js) - keep the two in step.
connectionSchema.methods.isTurnOf = function (user) {
    return this.scheduleUpdatedBy ? this.scheduleUpdatedBy !== user.id : this.initiatedBy !== user.role
}

// only these fields of a populated user are sent to the browser
let PUBLIC_PERSON = "id name role pictureUrl bio teachSkills learnSkills"

let Connection = mongoose.model("Connection", connectionSchema)

module.exports = { Connection, PUBLIC_PERSON }
