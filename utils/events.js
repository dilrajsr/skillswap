// One EventEmitter for the whole app.
// Routes only announce what happened ("a session was accepted"),
// and whoever cares listens: the socket layer pushes it to the browsers
// live, and the logger writes it to the activity log.
//
// Events:
//   "connection:changed" (connection, action, actorId)
//   "message:created"    (message)
//   "message:removed"    (message)
//   "notes:updated"      ({ connectionId, notes, updatedBy, updatedByName })
//   "user:suspended"     (userId)
//   "user:deleted"       (userId)
//   "activity"           (text)
let EventEmitter = require("events")

class AppEvents extends EventEmitter {}

let events = new AppEvents()

module.exports = events
