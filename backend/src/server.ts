import dotenv from "dotenv";
import express, { Request, Response } from "express";
import cors from "cors";
import path from "path";
import adminRoute from "./api/admin.js"
import chessRoute from "./api/chess.js";
import "./api/clearToken.js";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
  path: path.resolve(__dirname, "../.env")
});
const PORT = Number(process.env.PORT) || 9999;
const app = express();




const isProd = process.env.NODE_ENV === 'production';
const FRONTEND_DEV_URL = process.env.FRONTEND_DEV_URL || 'http://localhost:3000';
const FRONTEND_PROD_URL = process.env.FRONTEND_PROD_URL || process.env.WEB_URL || '';
const allowedOrigins = (process.env.ALLOWED_ORIGINS || [FRONTEND_DEV_URL, FRONTEND_PROD_URL].filter(Boolean).join(',')).split(',').filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('CORS not allowed for origin: ' + origin));
  },
  credentials: true,
  methods: ['GET','POST','PUT','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization','x-admin-token']
}));



app.use(express.json());

app.use("/admin", adminRoute);
app.use("/api/chess", chessRoute);

if (isProd) {
  const buildPath = path.resolve(__dirname, "../../frontend/dist");
  app.use(express.static(buildPath));

  app.get(/.*/, (req: Request, res: Response) => {
    res.sendFile(path.join(buildPath, "index.html"));
  });
}

// app.get("/", (req:Request, res:Response) => {
//   res.send("Hello world");
// })

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, "127.0.0.1", () => {
    console.log(`Server started at http://localhost:${PORT}`);
  });
}

export default app;

