// Multer setup for profile pictures and teacher introduction videos.
// After multer saves the file we also read its first bytes into a Buffer and check
// the "magic number": the mimetype is sent by the browser and can be faked,
// the bytes inside the file cannot.
let multer = require("multer")
let path = require("path")
let fs = require("fs")
let AppError = require("../utils/AppError")

// the extension is picked from the checked mimetype, not from the user's file name
let imageTypes = { "image/png": ".png", "image/jpeg": ".jpg" }
let videoTypes = { "video/mp4": ".mp4", "video/webm": ".webm" }

// how each type starts on the disk
let signatures = {
    "image/png": (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
    "video/webm": (b) => b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])),
    "video/mp4": (b) => b.subarray(4, 8).toString("ascii") === "ftyp"
}

function makeUpload(folder, allowedTypes, maxMB, message) {
    let storage = multer.diskStorage({
        destination: (req, file, cb) => {
            cb(null, path.join(__dirname, "..", "uploads", folder))
        },
        // unique name: user id + time
        filename: (req, file, cb) => {
            cb(null, req.user.id + "-" + Date.now() + allowedTypes[file.mimetype])
        }
    })

    return multer({
        storage: storage,
        fileFilter: (req, file, cb) => {
            if (allowedTypes[file.mimetype]) {
                cb(null, true)
            } else {
                cb(new AppError(400, message))
            }
        },
        limits: { fileSize: 1024 * 1024 * maxMB }
    })
}

let pictureUpload = makeUpload("profile-pictures", imageTypes, 15, "Only jpeg and png pictures are allowed")
let videoUpload = makeUpload("intro-videos", videoTypes, 50, "Only mp4 and webm videos are allowed")

async function fileLooksRight(file) {
    let handle = await fs.promises.open(file.path, "r")
    try {
        let firstBytes = Buffer.alloc(12)
        await handle.read(firstBytes, 0, 12, 0)
        return signatures[file.mimetype](firstBytes)
    } finally {
        await handle.close()
    }
}

// runs multer, then checks that a file was sent and that it really is what it claims
function handleUpload(upload, fieldName) {
    return (req, res, next) => {
        upload.single(fieldName)(req, res, async (err) => {
            if (err) return next(err)
            if (!req.file) {
                return next(new AppError(400, "Please choose a file."))
            }
            try {
                if (!(await fileLooksRight(req.file))) {
                    await fs.promises.unlink(req.file.path)
                    return next(new AppError(400, "The file content does not match its type."))
                }
                next()
            } catch (checkError) {
                next(checkError)
            }
        })
    }
}

module.exports = {
    uploadPicture: handleUpload(pictureUpload, "picture"),
    uploadVideo: handleUpload(videoUpload, "video")
}
