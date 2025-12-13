import { db } from "./db.js";
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import messageHandler from '../socketHandlers/messageHandler.js';

let io;

// Initialize Socket.IO
export const initSocket = (server) => {
  io = new Server(server, { cors: { origin: '*', methods: ['GET', 'POST'], },});

  // Authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;

      if (!token) {
        return next(new Error('Authentication error'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      socket.userEmail = decoded.email;

      next();
    } catch (error) {
      next(new Error('Authentication error'));
    }
  });

  // On connection
  io.on('connection', async (socket) => {
    console.log(`User connected: ${socket.userId} | Socket ID: ${socket.id}`);

    try {
      await db.query(
        'UPDATE users SET socket_id = ?, is_online = TRUE WHERE id = ?',
        [socket.id, socket.userId]
      );

      socket.join(`user_${socket.userId}`);

      await broadcastOnlineStatus(socket.userId, true);

      socket.emit('connected', { message: 'Connected successfully', userId: socket.userId,});
    } catch (error) {
      console.error('Error updating user status:', error);
    }

    // Message handlers
    messageHandler(io, socket);

    // Disconnect
    socket.on('disconnect', async () => {
      console.log(`User disconnected: ${socket.userId}`);
      try {
        await db.query(
          'UPDATE users SET socket_id = NULL, is_online = FALSE, last_seen = NOW() WHERE id = ?',[socket.userId]
        );

        await broadcastOnlineStatus(socket.userId, false);
      } catch (error) {
        console.error('Error on disconnect:', error);
      }
    });

    // Debug test
    socket.on('test', (data) => {
      console.log('Test event received:', data);
      socket.emit('test_response', { message: 'Test successful', data });
    });
  });
  return io;
};

// Helper: broadcast friend status
const broadcastOnlineStatus = async (userId, isOnline) => {
  try {
    const [friends] = await db.query(
      `SELECT 
        CASE 
          WHEN user_id = ? THEN friend_id
          ELSE user_id
        END as friend_id
      FROM friendships 
      WHERE (user_id = ? OR friend_id = ?) 
      AND status = 'accepted'`,
      [userId, userId, userId]
    );

    friends.forEach((friend) => {
      io.to(`user_${friend.friend_id}`).emit('user_status_change', { userId, isOnline, });
    });
  } catch (error) {
    console.error('Error broadcasting status:', error);
  }
};

// Get instance
export const getIO = () => {
  if (!io) throw new Error('Socket.IO not initialized');
  return io;
};