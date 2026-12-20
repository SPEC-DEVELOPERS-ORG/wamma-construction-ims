import "./config/env.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { normalizeOrigin, parseCorsOrigins } from "./config/env.js";
import { openApiSpec } from "./docs/swagger.js";
import { apiRateLimiter } from "./middleware/rateLimit.js";
import routes from "./routes/index.js";
import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";
import AppError from "./utils/AppError.js";

const app = express();

const trustProxy = process.env.TRUST_PROXY?.trim();
if (trustProxy) {
  if (trustProxy.toLowerCase() === "true") {
    app.set("trust proxy", true);
  } else if (trustProxy.toLowerCase() === "false") {
    app.set("trust proxy", false);
  } else if (/^-?\d+$/.test(trustProxy)) {
    app.set("trust proxy", Number(trustProxy));
  } else {
    app.set("trust proxy", trustProxy);
  }
}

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
    docs: "/api/docs",
  });
});

app.get("/api/docs.json", (req, res) => {
  res.json(openApiSpec);
});

app.use(
  "/api/docs",
  (req, res, next) => {
    // Allow Swagger UI inline scripts/styles on /api/docs without weakening /api/* CSP
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:;",
    );
    next();
  },
  swaggerUi.serve,
  swaggerUi.setup(openApiSpec, {
    customSiteTitle: "Wamma Construction IMS API Docs",
  }),
);

app.use("/api", apiRateLimiter, routes);

app.use(notFound);
app.use(errorHandler);

export default app;
