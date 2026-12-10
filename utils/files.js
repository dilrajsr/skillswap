let fs = require("fs")
let path = require("path")

let uploadsFolder = path.join(__dirname, "..", "uploads")

// removes an uploaded file (e.g. the old picture when a new one replaces it)
function deleteUploadedFile(url) {
    if (!url) return
    let fullPath = path.join(__dirname, "..", url)
    // never delete anything outside the uploads folder
    if (!fullPath.startsWith(uploadsFolder + path.sep)) return
    fs.unlink(fullPath, (err) => {
        if (err) console.log("could not delete old file:", err.message)
    })
}

module.exports = { deleteUploadedFile }
