let mongoose = require("mongoose")
let bcrypt = require("bcryptjs")
let crypto = require("crypto")

let coinEntrySchema = new mongoose.Schema({
    desc: String,
    amount: Number,
    date: String
}, { _id: false })

let userSchema = new mongoose.Schema({
    // our own public id (the Mongo _id is never sent to the browser)
    id: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    name: {
        type: String,
        required: [true, "Name is required."],
        trim: true,
        maxlength: [60, "Name can be at most 60 characters."]
    },
    email: {
        type: String,
        required: [true, "Email is required."],
        trim: true,
        lowercase: true,
        match: [/^\S+@\S+\.\S+$/, "Please enter a valid email address."]
    },
    password: { type: String, required: true },
    role: {
        type: String,
        required: true,
        enum: { values: ["learner", "teacher"], message: "Role must be learner or teacher." }
    },
    bio: { type: String, default: "", trim: true, maxlength: [500, "Bio can be at most 500 characters."] },
    teachSkills: { type: [String], default: [] },
    learnSkills: { type: [String], default: [] },
    coins: { type: Number, default: 0, min: 0 },
    coinHistory: { type: [coinEntrySchema], default: [] },
    pictureUrl: { type: String, default: "" },
    videoUrl: { type: String, default: "" },
    // admins can suspend an account - a suspended user cannot log in or use the API
    suspended: { type: Boolean, default: false }
}, { timestamps: true })

// one email can have one Teacher and one Learner profile
userSchema.index({ email: 1, role: 1 }, { unique: true })

// passwords are always stored as a bcrypt hash, never as plain text
userSchema.pre("save", async function () {
    if (this.isModified("password")) {
        this.password = await bcrypt.hash(this.password, 10)
    }
})

// accounts made by the first version of SkillSwap use "salt:hash" (scrypt)
function checkLegacyPassword(password, stored) {
    let [salt, hash] = stored.split(":")
    let attempt = crypto.scryptSync(password, salt, 32).toString("hex")
    return attempt.length === hash.length && crypto.timingSafeEqual(Buffer.from(attempt), Buffer.from(hash))
}

userSchema.methods.comparePassword = async function (password) {
    if (this.password.startsWith("$2")) {
        return bcrypt.compare(password, this.password)
    }
    // old scrypt hash: check it, then upgrade it to bcrypt
    if (this.password.includes(":") && checkLegacyPassword(password, this.password)) {
        this.password = password
        await this.save()
        return true
    }
    return false
}

let User = mongoose.model("User", userSchema)

// what the logged in user may see about themselves (no password)
function safeUser(u) {
    let { password, _id, __v, ...rest } = u.toObject ? u.toObject() : u
    return rest
}

// what other people may see (no email, no coin history either)
function publicUser(u) {
    let { password, email, coinHistory, _id, __v, suspended, ...rest } = u.toObject ? u.toObject() : u
    return rest
}

module.exports = { User, safeUser, publicUser }
