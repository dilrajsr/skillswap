// Role based privileges.
// The list lives in shared/rules.json so the React app uses the exact same rules
// to decide which buttons and pages to show. The server is the one that really
// enforces them (see requirePermission in middleware/auth.js and socket/index.js).
let rules = require("../shared/rules.json")

let PERMISSIONS = rules.permissions
let COINS = rules.coins

// can("teacher", "call:start") -> true
function can(role, permission) {
    let allowed = PERMISSIONS[permission]
    if (!allowed) {
        throw new Error("Unknown permission: " + permission)
    }
    return allowed.includes(role)
}

module.exports = { COINS, can }
