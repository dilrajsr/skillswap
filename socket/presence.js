// Who is online right now: userId -> number of open sockets (tabs).
let openSockets = new Map()

function add(userId) {
    openSockets.set(userId, (openSockets.get(userId) || 0) + 1)
}

// returns true when the user's last tab closed
function remove(userId) {
    let left = (openSockets.get(userId) || 1) - 1
    if (left <= 0) {
        openSockets.delete(userId)
        return true
    }
    openSockets.set(userId, left)
    return false
}

function isOnline(userId) {
    return openSockets.has(userId)
}

function onlineIds() {
    return [...openSockets.keys()]
}

module.exports = { add, remove, isOnline, onlineIds }
