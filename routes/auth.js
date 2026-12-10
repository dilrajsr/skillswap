let express = require("express")
let jwt = require("jsonwebtoken")
let router = express.Router()

let config = require("../config")
let { User, safeUser } = require("../models/User")
let { ADMIN_USER, isAdminLogin } = require("../config/admin")
let { createToken, verifyToken } = require("../middleware/auth")
let { validate, rules } = require("../middleware/validate")
let AppError = require("../utils/AppError")
let events = require("../utils/events")

// the answer for a successful login: the JWT + the user (the React app stores the token)
function loginAnswer(user) {
    return { token: createToken(user), user: safeUser(user) }
}

// register a new Learner or Teacher profile (admin can never be registered)
router.post("/register", validate(rules.register), async (req, res) => {
    let { name, email, password, role } = req.body

    if (email === ADMIN_USER.email) {
        throw new AppError(400, "This email cannot be used.")
    }

    let alreadyExists = await User.exists({ email: email, role: role })
    if (alreadyExists) {
        throw new AppError(400, `You already have a ${role} profile with this email.`)
    }

    // coins start at 0 - they are only earned by completing sessions.
    // The password is hashed with bcrypt by the pre("save") hook in models/User.js
    let newUser = await User.create({ name, email, password, role })

    events.emit("activity", `New ${role} registered: ${name}`)
    res.status(201).json(loginAnswer(newUser))
})

// login: if the email has more than one profile, the user has to choose one
router.post("/login", validate(rules.login), async (req, res) => {
    let { email, password } = req.body

    if (isAdminLogin(email, password)) {
        events.emit("activity", "Admin logged in")
        return res.json(loginAnswer(ADMIN_USER))
    }

    let found = await User.find({ email: email })
    let matches = []
    for (let user of found) {
        if (await user.comparePassword(password)) matches.push(user)
    }

    if (matches.length === 0) {
        throw new AppError(401, "Invalid email or password.")
    }

    let allowed = matches.filter((u) => !u.suspended)
    if (allowed.length === 0) {
        throw new AppError(403, "Your account has been suspended by an admin.", { suspended: true })
    }

    if (allowed.length === 1) {
        return res.json(loginAnswer(allowed[0]))
    }

    // more than one profile: give a short-lived token that only proves the password
    // was right. The browser keeps it in sessionStorage until a profile is picked.
    let pendingToken = jwt.sign(
        { purpose: "choose-profile", ids: allowed.map((u) => u.id) },
        config.jwtSecret,
        { expiresIn: "5m" }
    )
    res.json({ chooseProfile: allowed.map((u) => ({ id: u.id, role: u.role })), pendingToken })
})

// second step of login: pick one of the profiles from the pending token
router.post("/login/choose", validate(rules.chooseProfile), async (req, res) => {
    let decoded
    try {
        decoded = jwt.verify(req.body.pendingToken, config.jwtSecret)
    } catch (err) {
        throw new AppError(400, "Please login again.")
    }
    if (decoded.purpose !== "choose-profile" || !decoded.ids.includes(req.body.id)) {
        throw new AppError(400, "Please login again.")
    }

    let user = await User.findOne({ id: req.body.id })
    if (!user || user.suspended) {
        throw new AppError(400, "Please login again.")
    }
    res.json(loginAnswer(user))
})

// JWTs are stateless: logging out just means the browser forgets its token
router.post("/logout", (req, res) => {
    res.json({ message: "Logged out" })
})

// who is logged in right now?
router.get("/me", verifyToken, (req, res) => {
    res.json(safeUser(req.user))
})

module.exports = router
