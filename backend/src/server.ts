import http from "http";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import path from "path";
import { connectDB } from "./config/db.js";
import authRoutes from "./routes/auth.routes.js";
import staffRoutes from "./routes/staff.routes.js";
import storeRoutes from "./routes/store.routes.js";
import productRoutes from "./routes/product.routes.js";
import orderRoutes from "./routes/order.routes.js";
import couponRoutes from "./routes/coupon.routes.js";
import locationRoutes from "./routes/location.routes.js";
import { initWebSocket } from "./websocket.js";
import { ENV } from "./config/env.js";

const app = express();
const server = http.createServer(app);

// Trust first reverse-proxy hop (Render / Cloudflare) so rate limiters inspect real client IPs
app.set("trust proxy", 1);

const LAN_IPV4_RE =
  /^(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})$/;

function isOriginAllowed(origin: string): boolean {
  if (ENV.CORS_ORIGINS.includes(origin)) return true;
  if (!ENV.isProduction) return true;

  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    // Strict hostname checks (never substring matches like localhost.attacker.com)
    if (host === "localhost" || host === "127.0.0.1") return true;
    if (LAN_IPV4_RE.test(host)) return true;
  } catch {
    return false;
  }
  return false;
}

// Connect to MongoDB
connectDB();

// Hardened Security Middlewares (Rule 8)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: false,
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || isOriginAllowed(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS origin not allowed: ${origin}`));
    },
    credentials: true, // Allow HTTP-only cookies across requests
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["Content-Disposition"],
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));
app.use(cookieParser(ENV.COOKIE_SECRET));

// Serve uploaded assets with cross-origin permission (both direct /uploads and /api/uploads proxy paths)
app.use(
  ["/uploads", "/api/uploads"],
  express.static(path.join(process.cwd(), "uploads"), {
    setHeaders: (res) => {
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    },
  })
);

// Health check endpoint (both /health and /api/health)
app.get(["/health", "/api/health"], (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    service: "Gopal Camphor Logistics API",
    time: new Date().toISOString(),
  });
});

// Mount Routes
app.use("/api/auth", authRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/stores", storeRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/locations", locationRoutes);

// 404 Route Handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "Requested API endpoint not found",
  });
});

// Centralized Error Handling Middleware (Rule 9: readable error explanations)
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[Server Error]", err.stack || err.message);

  // Map client upload, CORS, and malformed JSON errors to 4xx instead of 500
  if (err?.name === "MulterError" || err?.message?.includes("Unsupported") || err?.message?.includes("Invalid")) {
    return res.status(400).json({
      success: false,
      message: err.message || "Invalid file upload request",
    });
  }
  if (err?.message?.startsWith("CORS origin not allowed")) {
    return res.status(403).json({
      success: false,
      message: err.message,
    });
  }
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Malformed JSON request body",
    });
  }

  return res.status(err?.status || 500).json({
    success: false,
    message: ENV.isProduction ? "Internal server error" : err.message,
  });
});

// Initialize WebSocket Server
initWebSocket(server);

server.listen(ENV.PORT, () => {
  console.log(`[Server] Gopal Camphor Logistics backend running in ${ENV.NODE_ENV} mode on port ${ENV.PORT}`);
  console.log(`[Server] CORS enabled for origins: ${ENV.CORS_ORIGINS.join(", ")}`);
  console.log(`[Server] WebSocket stream ready at ws://localhost:${ENV.PORT}/ws`);
});

export default app;
