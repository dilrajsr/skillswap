// Real-time layer (Socket.io): live chat, typing indicator, who is in the room,
// shared notes sync, live notifications, and WebRTC video/audio call signalling.
let { Server } = require("socket.io")

let config = require("../config")
let { userFromToken } = require("../middleware/auth")
let { can } = require("../config/permissions")
let { Connection } = require("../models/Connection")
let { createMessage, createSystemMessage } = require("../services/messages")
let presence = require("./presence")
let AppError = require("../utils/AppError")
let events = require("../utils/events")

let RING_TIMEOUT_MS = 35 * 1000

let userRoom = (id) => "user:" + id
let sessionRoom = (id) => "session:" + id

// running calls: connectionId -> { callerId, calleeId, callerSocket, calleeSocket, mode, state, startedAt, timer }
let calls = new Map()

function formatDuration(ms) {
    let seconds = Math.round(ms / 1000)
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}

function initSocket(httpServer) {
    let io = new Server(httpServer, {
        cors: { origin: config.clientUrl },
        maxHttpBufferSize: 200 * 1024
    })

    // ----- every socket must log in with the same JWT the REST API uses -----
    io.use(async (socket, next) => {
        try {
            let user = await userFromToken(socket.handshake.auth && socket.handshake.auth.token)
            socket.data.user = { id: user.id, name: user.name, role: user.role }
            next()
        } catch (err) {
            let error = new Error(err.message || "Please login first.")
            error.data = { status: err.status || 401 }
            next(error)
        }
    })

    // tells everybody in a session room who is there right now
    async function sendRoomPresence(connectionId) {
        let sockets = await io.in(sessionRoom(connectionId)).fetchSockets()
        let people = sockets.map((s) => s.data.user)
        let userIds = [...new Set(people.filter((p) => p.role !== "admin").map((p) => p.id))]
        let adminWatching = people.some((p) => p.role === "admin")
        io.to(sessionRoom(connectionId)).emit("room:presence", { connectionId, userIds, adminWatching })
    }

    function endCall(connectionId, reason, byUserId) {
        let call = calls.get(connectionId)
        if (!call) return
        calls.delete(connectionId)
        clearTimeout(call.timer)

        let label = call.mode === "audio" ? "Audio call" : "Video call"

        io.to(userRoom(call.callerId)).to(userRoom(call.calleeId))
            .emit("call:ended", { connectionId, reason, by: byUserId || null })

        if (call.state === "active") {
            createSystemMessage(connectionId, `${label} ended (${formatDuration(Date.now() - call.startedAt)})`).catch(console.error)
        } else if (reason === "no-answer") {
            createSystemMessage(connectionId, `Missed ${label.toLowerCase()}`).catch(console.error)
        }
    }

    io.on("connection", (socket) => {
        let user = socket.data.user
        socket.join(userRoom(user.id))
        if (user.role === "admin") socket.join("admins")
        presence.add(user.id)

        // wraps a handler: errors become { ok: false, message } in the acknowledgement
        function handle(event, handler) {
            socket.on(event, async (payload, ack) => {
                let reply = typeof ack === "function" ? ack : () => {}
                try {
                    let result = await handler(payload || {})
                    reply({ ok: true, ...result })
                } catch (err) {
                    if (!(err instanceof AppError)) console.error(err)
                    reply({ ok: false, message: err instanceof AppError ? err.message : "Something went wrong." })
                }
            })
        }

        function requireCan(permission) {
            if (!can(user.role, permission)) {
                throw new AppError(403, "Your role is not allowed to do this.")
            }
        }

        // participants only, unless an admin is allowed to watch (read-only)
        async function loadSession(connectionId, adminMayWatch) {
            let connection = typeof connectionId === "string" ? await Connection.findOne({ id: connectionId }) : null
            let allowed = connection && (connection.hasParticipant(user.id) || (adminMayWatch && user.role === "admin"))
            if (!allowed) {
                throw new AppError(404, "Session not found.")
            }
            return connection
        }

        function requireActive(connection) {
            if (connection.status !== "active") {
                throw new AppError(400, "This session is not active.")
            }
        }

        // ----- session room (chat & notes) -----

        handle("session:join", async ({ connectionId }) => {
            let connection = await loadSession(connectionId, true)
            socket.join(sessionRoom(connection.id))
            await sendRoomPresence(connection.id)

            let call = calls.get(connection.id)
            return { call: call ? { state: call.state, callerId: call.callerId, mode: call.mode } : null }
        })

        handle("session:leave", async ({ connectionId }) => {
            if (typeof connectionId !== "string") return {}
            socket.leave(sessionRoom(connectionId))
            await sendRoomPresence(connectionId)
            return {}
        })

        handle("chat:send", async ({ connectionId, text }) => {
            requireCan("chat:send")
            text = typeof text === "string" ? text.trim() : ""
            if (!text) throw new AppError(400, "Message cannot be empty.")
            if (text.length > 2000) throw new AppError(400, "Message can be at most 2000 characters.")

            let connection = await loadSession(connectionId, false)
            let message = await createMessage(connection, user, text)
            return { message }
        })

        socket.on("chat:typing", (payload) => {
            let connectionId = payload && payload.connectionId
            if (typeof connectionId !== "string" || !can(user.role, "chat:send")) return
            if (!socket.rooms.has(sessionRoom(connectionId))) return
            socket.to(sessionRoom(connectionId)).emit("chat:typing", {
                connectionId, userId: user.id, name: user.name, typing: !!payload.typing
            })
        })

        // ----- video or audio call: either participant can start and answer -----

        handle("call:invite", async ({ connectionId, mode }) => {
            requireCan("call:start")
            let callMode = mode === "audio" ? "audio" : "video"
            let connection = await loadSession(connectionId, false)
            requireActive(connection)

            if (calls.has(connection.id)) {
                throw new AppError(400, "A call is already running in this session.")
            }
            let calleeId = connection.otherParticipantId(user.id)
            if (!presence.isOnline(calleeId)) {
                throw new AppError(400, "The other person is offline right now.")
            }

            let call = {
                callerId: user.id,
                calleeId: calleeId,
                callerSocket: socket.id,
                calleeSocket: null,
                mode: callMode,
                state: "ringing",
                startedAt: null
            }
            call.timer = setTimeout(() => endCall(connection.id, "no-answer"), RING_TIMEOUT_MS)
            calls.set(connection.id, call)

            io.to(userRoom(calleeId)).emit("call:incoming", {
                connectionId: connection.id,
                from: { id: user.id, name: user.name },
                skill: connection.skill,
                mode: callMode
            })
            return {}
        })

        handle("call:accept", async ({ connectionId }) => {
            requireCan("call:join")
            let call = calls.get(connectionId)
            if (!call || call.calleeId !== user.id || call.state !== "ringing") {
                throw new AppError(400, "This call is no longer ringing.")
            }
            let connection = await loadSession(connectionId, false)
            requireActive(connection)

            clearTimeout(call.timer)
            call.state = "active"
            call.startedAt = Date.now()
            call.calleeSocket = socket.id

            io.to(call.callerSocket).emit("call:accepted", { connectionId, mode: call.mode })
            socket.to(userRoom(user.id)).emit("call:ended", { connectionId, reason: "answered-elsewhere" })
            createSystemMessage(connectionId, `${call.mode === "audio" ? "Audio" : "Video"} call started`).catch(console.error)
            return {}
        })

        handle("call:decline", async ({ connectionId }) => {
            let call = calls.get(connectionId)
            if (!call || call.calleeId !== user.id || call.state !== "ringing") return {}
            endCall(connectionId, "declined", user.id)
            return {}
        })

        handle("call:end", async ({ connectionId }) => {
            let call = calls.get(connectionId)
            if (!call || (call.callerId !== user.id && call.calleeId !== user.id)) return {}
            endCall(connectionId, "hung-up", user.id)
            return {}
        })

        // WebRTC offer / answer / ice candidates, passed to the other tab in the call only
        socket.on("call:signal", (payload) => {
            let connectionId = payload && payload.connectionId
            let data = payload && payload.data
            let call = calls.get(connectionId)
            if (!call || call.state !== "active") return
            if (!data || typeof data !== "object" || !["offer", "answer", "ice"].includes(data.type)) return

            let target = null
            if (socket.id === call.callerSocket) target = call.calleeSocket
            if (socket.id === call.calleeSocket) target = call.callerSocket
            if (target) {
                io.to(target).emit("call:signal", { connectionId, data })
            }
        })

        // ----- leaving -----

        let sessionRooms = []
        socket.on("disconnecting", () => {
            sessionRooms = [...socket.rooms].filter((r) => r.startsWith("session:")).map((r) => r.slice(8))
        })

        socket.on("disconnect", () => {
            presence.remove(user.id)
            for (let [connectionId, call] of calls) {
                if (call.callerSocket === socket.id || call.calleeSocket === socket.id) {
                    endCall(connectionId, "disconnected", user.id)
                }
            }
            sessionRooms.forEach((id) => sendRoomPresence(id).catch(console.error))
        })
    })

    // ----- things that happened in the REST API, pushed live to the right people -----

    events.on("message:created", (message) => {
        io.to(sessionRoom(message.connectionId)).emit("chat:message", message)
    })

    events.on("message:removed", (message) => {
        io.to(sessionRoom(message.connectionId)).emit("chat:removed", { id: message.id, connectionId: message.connectionId })
    })

    events.on("notes:updated", (payload) => {
        io.to(sessionRoom(payload.connectionId)).emit("notes:updated", payload)
    })

    events.on("connection:changed", (connection, action, actorId) => {
        io.to(userRoom(connection.teacherId)).to(userRoom(connection.learnerId)).to("admins").emit("connections:changed", {
            id: connection.id,
            status: action === "deleted" ? "deleted" : connection.status,
            action,
            actorId,
            initiatedBy: connection.initiatedBy,
            teacherId: connection.teacherId,
            teacherName: connection.teacherName,
            learnerId: connection.learnerId,
            learnerName: connection.learnerName,
            skill: connection.skill,
            scheduledFor: connection.scheduledFor,
            durationMinutes: connection.durationMinutes,
            callMode: connection.callMode,
            scheduleUpdatedBy: connection.scheduleUpdatedBy
        })
        if (connection.status !== "active" || action === "deleted") {
            endCall(connection.id, "session-ended")
        }
    })

    function closeAccount(userId, reason) {
        io.to(userRoom(userId)).emit("account:closed", { reason })
        io.in(userRoom(userId)).disconnectSockets(true)
    }
    events.on("user:suspended", (userId) => closeAccount(userId, "suspended"))
    events.on("user:deleted", (userId) => closeAccount(userId, "deleted"))

    return io
}

module.exports = { initSocket }
