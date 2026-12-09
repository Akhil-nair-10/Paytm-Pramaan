import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import dns from "dns";

import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import financialRoutes from "./routes/financialRoutes.js";
import assistantRoutes from "./routes/assistantRoutes.js";
import passportRoutes from "./routes/passportRoutes.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";

const app = express();

app.set("trust proxy", 1);

const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 250,
});

dns.setServers([
    '1.1.1.1',
    '8.8.8.8'
]);

app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));
app.use("/api", apiRateLimiter);

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    data: { status: "ok" },
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/financial", financialRoutes);
app.use("/api/assistant", assistantRoutes);
app.use("/api/passport", passportRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
