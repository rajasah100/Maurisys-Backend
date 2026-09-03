const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const dotenv = require("dotenv");

dotenv.config();

// Connect to MongoDB (cached connection for serverless).
// Fire-and-forget: mongoose buffers queries until the handshake resolves. The
// catch is required — an unhandled rejection would take the process down, and
// a DB outage should surface as a failing request, not a dead server.
connectDB().catch((error) => {
  console.error(`Database Error: ${error.message}`);
});

const app = express();

// CORS — allow frontend origin(s)
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  process.env.CLIENT_URL, // production frontend URL from env
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, Postman)
      if (!origin) return callback(null, true);
      const { hostname } = new URL(origin);
      if (
        allowedOrigins.includes(origin) ||
        hostname === "maurisys.com" ||
        hostname.endsWith(".maurisys.com") ||
        /\.vercel\.app$/.test(hostname)
      ) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "API is running...",
    version: "cors-debug-v2",
    allowedOrigins,
  });
});

// Mount a route module defensively — if requiring it throws (e.g. a
// dependency wasn't installed on the deploy), the whole app must NOT go
// down with it. Without this, one broken feature (like /api/upload if
// `cloudinary` isn't installed) would crash every route, including
// /api/auth/login, and the browser would misreport it as a CORS error
// because the crashed function never got to send CORS headers.
const safeUse = (path, loader) => {
  try {
    app.use(path, loader());
  } catch (error) {
    console.error(`Failed to load route "${path}":`, error.message);
    app.use(path, (req, res) => {
      res.status(503).json({
        success: false,
        message: `${path} is temporarily unavailable (server misconfiguration)`,
      });
    });
  }
};

// API Routes
safeUse("/api/auth", () => require("./routes/authRoutes"));
safeUse("/api/services", () => require("./routes/serviceRoutes"));
safeUse("/api/portfolio", () => require("./routes/portfolioRoutes"));
safeUse("/api/products", () => require("./routes/productRoutes"));
safeUse("/api/blogs", () => require("./routes/blogRoutes"));
safeUse("/api/contact", () => require("./routes/contactRoutes"));
// safeUse('/api/plans', () => require('./routes/planRoutes'));
safeUse("/api/reviews", () => require("./routes/reviewRoutes"));
safeUse("/api/upload", () => require("./routes/uploadRoutes"));
safeUse("/api/team", () => require("./routes/teamRoutes"));
safeUse("/api/partners", () => require("./routes/partnerRoutes"));
safeUse("/api/chat", () => require("./routes/chatRoutes"));
safeUse("/api/pricing", () => require("./routes/pricingRoutes"));

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res
    .status(500)
    .json({ success: false, message: err.message || "Server Error" });
});

// Only run app.listen() in local development.
// On Vercel, the platform invokes the exported app directly.
if (process.env.NODE_ENV !== "production") {
  const PORT = process.env.PORT || 5001;
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;
