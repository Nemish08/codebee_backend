const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const userRoutes = require("./routes/user.routes");
const problemRoutes = require("./routes/problem.routes");
const app = express();
const tutorRoutes = require("./routes/tutor.routes")
const attempts = require("./routes/problemAttempts.routes");
const infractions = require("./routes/infraction.routes");
const contestRoutes = require("./routes/contest.routes");
const roadmapRoutes = require("./routes/roadmap.routes"); // <-- ADDED THIS LINE

app.use(helmet());
app.use(cors());
app.use(express.json());

// Extract IP middleware
app.use((req, res, next) => {
  req.headers.ipAddress = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
  req.headers.userAgent = req.headers["user-agent"];
  next();
});

app.use("/api/users", userRoutes);
app.use("/api/problems",problemRoutes);
app.use("/api/tutor",tutorRoutes);
app.use("/api/attempts",attempts);
app.use("/api/infractions", infractions);
app.use("/api/contests", contestRoutes);
app.use("/api/roadmaps", roadmapRoutes); // <-- ADDED THIS LINE

module.exports = app;