import "./config/env.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { normalizeOrigin, parseCorsOrigins } from "./config/env.js";
import routes from "./routes/index.js";
import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";
import AppError from "./utils/AppError.js";

const app = express();

export function createCorsOptions() {
  return {
    origin(requestOrigin, callback) {
      // Allow non-browser clients (curl, server-to-server, health checks) without Origin
      if (!requestOrigin) {
        return callback(null, true);
      }

      const allowedOrigins = parseCorsOrigins(process.env.CORS_ORIGINS);
      if (allowedOrigins.includes("*")) {
        return callback(null, true);
      }

      const normalized = normalizeOrigin(requestOrigin);
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }

      return callback(
        new AppError(`CORS policy blocked request from origin: ${requestOrigin}`, 403),
      );
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "X-Company-Id",
    ],
  };
}

app.use(helmet());
app.use(cors(createCorsOptions()));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to Wamma Construction IMS API",
  });
});

app.use("/api", routes);

app.use(notFound);
app.use(errorHandler);

export default app;
