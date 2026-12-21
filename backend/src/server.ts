import http from "http";
import app from "./app.js";
import { connectDB } from "./config/db.js";
import { initWebSocket } from "./websocket.js";
import { ENV } from "./config/env.js";

// Connect to MongoDB
connectDB();

const server = http.createServer(app);

// Initialize WebSocket Server
initWebSocket(server);

server.listen(ENV.PORT, () => {
  console.log(`[Server] Gopal Camphor Logistics backend running in ${ENV.NODE_ENV} mode on port ${ENV.PORT}`);
  console.log(`[Server] CORS enabled for origins: ${ENV.CORS_ORIGINS.join(", ")}`);
  console.log(`[Server] WebAuthn origins: ${ENV.WEBAUTHN_ORIGINS.join(", ")}`);
  console.log(`[Server] WebSocket stream ready at ws://localhost:${ENV.PORT}/ws`);
});

export default app;
