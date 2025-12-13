import express from "express";
import cors from "cors";
import http from 'http';
import {connectDB} from "./config/db.js";
import { initSocket } from './config/socket.js';
import authRoutes from "./routes/authRoutes.js";
import friendRoutes from './routes/friendRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';
import messageRoutes from './routes/messageRoutes.js';

await connectDB();

const app = express();
const server = http.createServer(app);
initSocket(server);
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/friends', friendRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/messages', messageRoutes);

app.get("/", (req, res) => {
  res.send(`SwiftTalk Backend Running at ${new Date().toISOString()}`);
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT} with socket.io enabled`));