// MongoDB connection (local MongoDB or MongoDB Atlas - just change MONGO_URL)
let mongoose = require("mongoose")
let config = require("./index")

async function connectDB() {
    await mongoose.connect(config.mongoUrl)
    console.log("Connected to MongoDB")
}

module.exports = connectDB
