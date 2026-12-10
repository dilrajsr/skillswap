// Activity log: every "activity" event is appended to logs/activity.log.
// Uses a write stream (the file is opened once and kept open) and a read stream
// with readline to read the newest lines back for the admin panel.
let fs = require("fs")
let path = require("path")
let readline = require("readline")
let events = require("./events")

let logFolder = path.join(__dirname, "..", "logs")
let logFile = path.join(logFolder, "activity.log")

fs.mkdirSync(logFolder, { recursive: true })
let logStream = fs.createWriteStream(logFile, { flags: "a" })

events.on("activity", (text) => {
    logStream.write(`[${new Date().toISOString()}] ${text}\n`)
})

// returns the last `count` lines of the log (newest first)
async function readLastLines(count) {
    if (!fs.existsSync(logFile)) return []

    let lines = []
    let reader = readline.createInterface({ input: fs.createReadStream(logFile), crlfDelay: Infinity })
    for await (let line of reader) {
        if (!line) continue
        lines.push(line)
        if (lines.length > count) lines.shift()
    }
    return lines.reverse()
}

module.exports = { readLastLines }
