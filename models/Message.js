// One chat message inside a session (connection).
// kind "text"   - written by the teacher or the learner
//      "system"  - written by the server, e.g. "Video call started"
let mongoose = require("mongoose")
let crypto = require("crypto")

let messageSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    connectionId: { type: String, required: true, index: true },
    senderId: { type: String, default: null },
    kind: { type: String, enum: ["text", "system"], default: "text" },
    text: {
        type: String,
        required: [true, "Message cannot be empty."],
        trim: true,
        maxlength: [2000, "Message can be at most 2000 characters."]
    },
    // set when an admin removes the message (the text is hidden from everyone)
    removed: { type: Boolean, default: false }
}, {
    timestamps: true,
    toJSON: {
        virtuals: true,
        transform: (doc, ret) => {
            delete ret._id
            delete ret.__v
            if (ret.removed) ret.text = ""
            return ret
        }
    }
})

messageSchema.virtual("sender", {
    ref: "User",
    localField: "senderId",
    foreignField: "id",
    justOne: true
})

let Message = mongoose.model("Message", messageSchema)

module.exports = { Message }
