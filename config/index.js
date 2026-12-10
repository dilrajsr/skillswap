// All settings come from environment variables (.env file in development).
// process.env is a Node global object - dotenv fills it from the .env file.
require("dotenv").config({ quiet: true })

let config = {
    port: Number(process.env.PORT) || 3000,
    mongoUrl: process.env.MONGO_URL || "mongodb://127.0.0.1:27017/skillswap",
    jwtSecret: process.env.JWT_SECRET || "skillswap-jwt-secret",
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "2h",
    // the React dev server (Vite) runs on another port, so CORS has to allow it
    clientUrl: (process.env.CLIENT_URL || "http://localhost:5173").split(",").map((url) => url.trim()),
    adminEmail: (process.env.ADMIN_EMAIL || "admin@skillswap.com").toLowerCase(),
    adminPassword: process.env.ADMIN_PASSWORD || "admin123",
    isProduction: process.env.NODE_ENV === "production"
}

if (config.isProduction && !process.env.JWT_SECRET) {
    console.warn("WARNING: JWT_SECRET is not set - using the development secret.")
}

module.exports = config
