// The admin account is fixed in the code / .env and is never stored in the database.
let bcrypt = require("bcryptjs")
let config = require("./index")

let ADMIN_USER = {
    id: "admin-001",
    name: "Admin",
    email: config.adminEmail,
    role: "admin",
    bio: "",
    teachSkills: [],
    learnSkills: [],
    coins: 0,
    coinHistory: [],
    pictureUrl: "",
    videoUrl: "",
    suspended: false
}

// hashed once at start-up so the login check works the same way as for normal users
let adminPasswordHash = bcrypt.hashSync(config.adminPassword, 10)

function isAdminLogin(email, password) {
    return email === ADMIN_USER.email && bcrypt.compareSync(password, adminPasswordHash)
}

module.exports = { ADMIN_USER, isAdminLogin }
