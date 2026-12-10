// Chat messages are created here, both by the REST route and by the socket server.
// Every new message is announced with the "message:created" event; the socket
// layer then pushes it live to everybody in that session's room.
let { Message } = require("../models/Message")
let { PUBLIC_PERSON } = require("../models/Connection")
let AppError = require("../utils/AppError")
let events = require("../utils/events")

async function createMessage(connection, sender, text) {
    if (!connection.hasParticipant(sender.id)) {
        throw new AppError(403, "This is not your session.")
    }
    if (connection.status !== "active") {
        throw new AppError(400, "Chat is only open while the session is active.")
    }

    let message = await Message.create({
        connectionId: connection.id,
        senderId: sender.id,
        kind: "text",
        text: text
    })
    await message.populate({ path: "sender", select: PUBLIC_PERSON })

    let json = message.toJSON()
    events.emit("message:created", json)
    return json
}

// a line written by the server, e.g. "Video call started"
async function createSystemMessage(connectionId, text) {
    let message = await Message.create({ connectionId, kind: "system", text })
    let json = message.toJSON()
    events.emit("message:created", json)
    return json
}

async function listMessages(connectionId) {
    let messages = await Message.find({ connectionId })
        .sort({ createdAt: 1 })
        .populate({ path: "sender", select: PUBLIC_PERSON })
    return messages.map((m) => m.toJSON())
}

module.exports = { createMessage, createSystemMessage, listMessages }
