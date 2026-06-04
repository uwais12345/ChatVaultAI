import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { apiRouter } from "./routes/api.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middlewares
app.use(cors({
  origin: "*", // Allow all origins for local/personal use simplicity
  methods: ["GET", "POST", "DELETE"]
}));
app.use(express.json({ limit: "50mb" })); // Large payload size allowed for chats
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// API routes mount
app.use("/api", apiRouter);

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// Start server
app.listen(PORT, () => {
  console.log(`ChatGPT Conversation Exporter Backend listening on http://localhost:${PORT}`);
});
