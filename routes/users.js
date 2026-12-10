let express = require("express")
let router = express.Router()

let { User, safeUser, publicUser } = require("../models/User")
let { verifyToken, requirePermission } = require("../middleware/auth")
let { validate, rules } = require("../middleware/validate")
let { uploadPicture, uploadVideo } = require("../middleware/upload")
let { deleteUploadedFile } = require("../utils/files")
let AppError = require("../utils/AppError")

// ----- public tutor info (home page, Find Tutor and the tutor profile) -----

router.get("/tutors", async (req, res) => {
    let tutors = await User.find({ role: "teacher", suspended: { $ne: true } }).sort({ coins: -1 })
    res.json(tutors.map(publicUser))
})

router.get("/tutors/:id", async (req, res) => {
    let tutor = await User.findOne({ id: req.params.id, role: "teacher", suspended: { $ne: true } })
    if (!tutor) {
        throw new AppError(404, "Tutor not found")
    }
    res.json(publicUser(tutor))
})

// ----- teachers (and admins) can browse learners and what they want to learn -----

router.get("/learners", verifyToken, requirePermission("learners:browse"), async (req, res) => {
    let learners = await User.find({ role: "learner", suspended: { $ne: true } }).sort({ name: 1 })
    res.json(learners.map(publicUser))
})

// ----- leaderboard (logged in users only) -----

router.get("/leaderboard", verifyToken, async (req, res) => {
    let notSuspended = { suspended: { $ne: true } }
    let tutors = await User.find({ role: "teacher", ...notSuspended }).sort({ coins: -1 })
    let learners = await User.find({ role: "learner", ...notSuspended }).sort({ coins: -1 })
    res.json({ tutors: tutors.map(publicUser), learners: learners.map(publicUser) })
})

// ----- edit my profile -----

router.put("/profile", verifyToken, requirePermission("profile:edit"), validate(rules.profile), async (req, res) => {
    req.user.name = req.body.name
    req.user.bio = req.body.bio || ""
    await req.user.save()
    res.json(safeUser(req.user))
})

// ----- skills: teachers keep "teach" skills, learners keep "learn" skills -----

function mySkillList(user) {
    if (user.role === "teacher") return user.teachSkills
    if (user.role === "learner") return user.learnSkills
    throw new AppError(403, "Admins don't have skills.")
}

router.post("/skills", verifyToken, validate(rules.skill), async (req, res) => {
    let list = mySkillList(req.user)
    let skill = req.body.skill

    if (list.some((s) => s.toLowerCase() === skill.toLowerCase())) {
        throw new AppError(400, "You already added this skill.")
    }
    if (list.length >= 30) {
        throw new AppError(400, "You can add at most 30 skills.")
    }

    list.push(skill)
    await req.user.save()
    res.json(safeUser(req.user))
})

router.delete("/skills/:index", verifyToken, validate(rules.skillIndex), async (req, res) => {
    let list = mySkillList(req.user)
    let index = req.params.index
    if (index >= list.length) {
        throw new AppError(404, "Skill not found")
    }

    list.splice(index, 1)
    await req.user.save()
    res.json(safeUser(req.user))
})

// ----- uploads -----

// profile picture: teachers and learners
router.post("/profile/picture", verifyToken, requirePermission("profile:edit"), uploadPicture, async (req, res) => {
    deleteUploadedFile(req.user.pictureUrl)
    req.user.pictureUrl = "/uploads/profile-pictures/" + req.file.filename
    await req.user.save()
    res.json(safeUser(req.user))
})

// introduction video: teachers only
router.post("/profile/video", verifyToken, requirePermission("video:upload"), uploadVideo, async (req, res) => {
    deleteUploadedFile(req.user.videoUrl)
    req.user.videoUrl = "/uploads/intro-videos/" + req.file.filename
    await req.user.save()
    res.json(safeUser(req.user))
})

router.delete("/profile/video", verifyToken, requirePermission("video:upload"), async (req, res) => {
    deleteUploadedFile(req.user.videoUrl)
    req.user.videoUrl = ""
    await req.user.save()
    res.json(safeUser(req.user))
})

module.exports = router
