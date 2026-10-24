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
import priceRoutes from "./routes/price.routes.js";
import orderRoutes from "./routes/order.routes.js";
import expenseRoutes from "./routes/expense.routes.js";
import couponRoutes from "./routes/coupon.routes.js";
import locationRoutes from "./routes/location.routes.js";
import { initWebSocket } from "./websocket.js";
import { ENV } from "./config/env.js";

const app = express();
const server = http.createServer(app);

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
      if (!origin) return callback(null, true);
      const isAllowed =
        ENV.CORS_ORIGINS.includes(origin) ||
        origin.endsWith(".trycloudflare.com") ||
        origin.endsWith(".loca.lt") ||
        origin.includes("localhost") ||
        origin.includes("127.0.0.1") ||
        /^https?:\/\/(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)/.test(origin);
      if (isAllowed || !ENV.isProduction) {
        return callback(null, true);
      }
      return callback(new Error(`CORS origin not allowed: ${origin}`));
    },
    credentials: true, // Allow HTTP-only cookies across requests
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));
app.use(cookieParser(ENV.COOKIE_SECRET));

// Serve uploaded profile assets with cross-origin permission
app.use(
  "/uploads",
  express.static(path.join(process.cwd(), "uploads"), {
    setHeaders: (res) => {
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    },
  })
);

// Health check endpoint
app.get("/health", (_req: Request, res: Response) => {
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
app.use("/api/prices", priceRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/expenses", expenseRoutes);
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
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[Server Error]", err.stack || err.message);
  res.status(500).json({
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
