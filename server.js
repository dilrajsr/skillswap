let http = require("http")
let path = require("path")
let fs = require("fs")
let express = require("express")
let cors = require("cors")

let config = require("./config")
let connectDB = require("./config/db")
let { initSocket } = require("./socket")
let { apiNotFound, errorHandler } = require("./middleware/errorHandler")
require("./utils/logger") // starts writing the activity log

let app = express()

// the React dev server runs on another port (5173) - CORS lets it call this API
app.use(cors({ origin: config.clientUrl }))
app.use(express.json({ limit: "100kb" }))

// small request logger (a custom middleware)
app.use((req, res, next) => {
    if (!config.isProduction && req.path.startsWith("/api")) {
        let started = Date.now()
        res.on("finish", () => console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - started}ms`))
    }
    next()
})

// ----- REST API -----
app.use("/api", require("./routes/auth"))
app.use("/api", require("./routes/users"))
app.use("/api/connections", require("./routes/connections"))
app.use("/api/admin", require("./routes/admin"))
app.use("/api", apiNotFound)

// uploaded pictures and videos (static also supports video seeking)
app.use("/uploads", express.static(path.join(__dirname, "uploads")))
// a missing upload is a real 404 - without this the React catch-all below would answer
// with index.html (status 200), and the browser would show a broken image
app.use("/uploads", (req, res) => res.status(404).end())

// ----- React app (after `npm run build`) -----
let clientBuild = path.join(__dirname, "client", "dist")
if (fs.existsSync(clientBuild)) {
    app.use(express.static(clientBuild))
    // React Router handles every other page address in the browser
    app.get("/{*page}", (req, res) => {
        res.sendFile(path.join(clientBuild, "index.html"))
    })
} else {
    app.get("/", (req, res) => {
        res.send(`<p>API is running. Start the React app with <code>npm run client</code>
            and open <a href="http://localhost:5173">http://localhost:5173</a>,
            or run <code>npm run build</code> to serve it from here.</p>`)
    })
}

// last safety net: every error becomes a JSON answer
app.use(errorHandler)

// Express runs inside a plain Node http server, so Socket.io can share the same port
let server = http.createServer(app)
initSocket(server)

// e.g. "npm start" is still running in another terminal
server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
        console.error(`\nPort ${config.port} is already in use - SkillSwap is probably already running in another terminal.`)
        console.error(`Stop that one (Ctrl+C) or start this one on another port, e.g. PORT=3001.\n`)
    } else {
        console.error(err)
    }
    process.exit(1)
})

connectDB()
    .then(() => {
        server.listen(config.port, () => {
            console.log(`SkillSwap is running on http://localhost:${config.port}`)
        })
    })
    .catch((err) => {
        console.error("MongoDB connection failed:", err.message)
        process.exit(1)
    })
