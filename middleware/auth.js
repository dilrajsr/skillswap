let jwt = require("jsonwebtoken")
let config = require("../config")
let { User } = require("../models/User")
let { ADMIN_USER } = require("../config/admin")
let { can } = require("../config/permissions")
let AppError = require("../utils/AppError")

// a login token: { id, role } signed with the secret
function createToken(user) {
    return jwt.sign({ id: user.id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn })
}

// finds the full account behind a token (admin lives in the code, everyone else in MongoDB)
async function loadUser(id) {
    if (id === ADMIN_USER.id) return ADMIN_USER
    return User.findOne({ id: id })
}

// checks a token and gives back the account, or throws an AppError
// (also used by the socket server, see socket/index.js)
async function userFromToken(token) {
    if (!token) {
        throw new AppError(401, "Please login first.")
    }

    let decoded
    try {
        decoded = jwt.verify(token, config.jwtSecret)
    } catch (err) {
        throw new AppError(401, "Session expired. Please login again.")
    }
    // the short "choose a profile" token cannot be used as a login
    if (decoded.purpose) {
        throw new AppError(401, "Please login first.")
    }

    // find the full profile, so a deleted user cannot keep using an old token
    let user = await loadUser(decoded.id)
    if (!user) {
        throw new AppError(401, "Account not found.")
    }
    if (user.suspended) {
        throw new AppError(403, "Your account has been suspended by an admin.", { suspended: true })
    }
    return user
}

// the React app sends the token in the header:  Authorization: Bearer <token>
async function verifyToken(req, res, next) {
    let header = req.headers.authorization || ""
    let token = header.startsWith("Bearer ") ? header.slice(7) : null
    req.user = await userFromToken(token)
    next()
}

// authorization by role: requireRole("teacher") or requireRole("teacher", "admin")
function requireRole(...roles) {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            throw new AppError(403, `Only ${roles.join(" / ")}s can do this.`)
        }
        next()
    }
}

// authorization by privilege, looked up in shared/rules.json
function requirePermission(permission) {
    return (req, res, next) => {
        if (!can(req.user.role, permission)) {
            throw new AppError(403, "Your role is not allowed to do this.")
        }
        next()
    }
}

module.exports = { createToken, userFromToken, verifyToken, requireRole, requirePermission }
