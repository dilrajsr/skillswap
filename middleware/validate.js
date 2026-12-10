// Request validation with express-validator.
// validate(rules) runs the rules, then stops the request with 400 if any failed.
let { body, param, validationResult } = require("express-validator")

function validate(rules) {
    return [
        ...rules,
        (req, res, next) => {
            let result = validationResult(req)
            if (!result.isEmpty()) {
                let errors = result.array().map((e) => ({ field: e.path, message: e.msg }))
                return res.status(400).json({ message: errors[0].message, errors: errors })
            }
            next()
        }
    ]
}

let optionalScheduleFields = [
    body("scheduledFor").optional({ values: "null" }).custom((v) => v === "" || !Number.isNaN(Date.parse(v))).withMessage("Please choose a valid date and time."),
    body("durationMinutes").optional().isIn([30, 45, 60]).withMessage("Duration must be 30, 45, or 60 minutes.").toInt(),
    body("callMode").optional().isIn(["video", "audio"]).withMessage("Call mode must be video or audio."),
    body("agenda").optional({ values: "null" }).isString().trim().isLength({ max: 300 }).withMessage("Agenda can be at most 300 characters.")
]

let rules = {
    register: [
        body("name").isString().withMessage("Please fill in all fields.").trim()
            .notEmpty().withMessage("Please enter your name.")
            .isLength({ max: 60 }).withMessage("Name can be at most 60 characters."),
        body("email").isString().withMessage("Please fill in all fields.").trim().toLowerCase()
            .isEmail().withMessage("Please enter a valid email address."),
        body("password").isString().withMessage("Please fill in all fields.")
            .isLength({ min: 6 }).withMessage("Password must be at least 6 characters."),
        body("role").isIn(["learner", "teacher"]).withMessage("Role must be learner or teacher.")
    ],
    login: [
        body("email").isString().trim().toLowerCase().notEmpty().withMessage("Please enter email and password."),
        body("password").isString().notEmpty().withMessage("Please enter email and password.")
    ],
    chooseProfile: [
        body("id").isString().notEmpty().withMessage("Please choose a profile."),
        body("pendingToken").isString().notEmpty().withMessage("Please login again.")
    ],
    profile: [
        body("name").isString().withMessage("Name cannot be empty.").trim()
            .notEmpty().withMessage("Name cannot be empty.")
            .isLength({ max: 60 }).withMessage("Name can be at most 60 characters."),
        body("bio").optional({ values: "null" }).isString().trim()
            .isLength({ max: 500 }).withMessage("Bio can be at most 500 characters.")
    ],
    skill: [
        body("skill").isString().withMessage("Please enter a skill.").trim()
            .notEmpty().withMessage("Please enter a skill.")
            .isLength({ max: 40 }).withMessage("A skill can be at most 40 characters.")
    ],
    skillIndex: [
        param("index").isInt({ min: 0 }).withMessage("Skill not found").toInt()
    ],
    connectionRequest: [
        body("skill").isString().withMessage("Please choose a skill first.").trim()
            .notEmpty().withMessage("Please choose a skill first."),
        ...optionalScheduleFields
    ],
    scheduleUpdate: [
        ...optionalScheduleFields
    ],
    notesUpdate: [
        body("notes").isString().withMessage("Notes must be text.")
            .isLength({ max: 10000 }).withMessage("Notes can be at most 10,000 characters.")
    ],
    message: [
        body("text").isString().withMessage("Message cannot be empty.").trim()
            .notEmpty().withMessage("Message cannot be empty.")
            .isLength({ max: 2000 }).withMessage("Message can be at most 2000 characters.")
    ],
    suspend: [
        body("suspended").isBoolean().withMessage("suspended must be true or false.").toBoolean()
    ]
}

module.exports = { validate, rules }
