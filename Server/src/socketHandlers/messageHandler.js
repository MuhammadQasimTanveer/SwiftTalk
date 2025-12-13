import {db} from '../config/db.js';

const messageHandler = (io, socket) => {
  
  // Send Message
  socket.on('send_message', async (data) => {
    try {
      const { conversationId, receiverId, message } = data;
      const senderId = socket.userId;

      if (!conversationId || !receiverId || !message) {
        socket.emit('message_error', { message: 'Invalid data' });
        return;
      }

      // Save message
      const [result] = await db.query(
        `INSERT INTO messages (conversation_id, sender_id, receiver_id, message, status) 
         VALUES (?, ?, ?, ?, ?)`, [conversationId, senderId, receiverId, message, 'sent']
      );

      const messageId = result.insertId;

      // Update conversation
      await db.query(
        `UPDATE conversations SET last_message = ?, last_message_time = NOW() WHERE id = ?`, [message, conversationId]
      );

      // Get full message data
      const [messageData] = await db.query(
        `SELECT 
          m.*,
          s.name as sender_name
        FROM messages m
        JOIN users s ON m.sender_id = s.id
        WHERE m.id = ?`,
        [messageId]
      );

      const fullMessage = messageData[0];

      // Emit to sender
      socket.emit('message_sent', fullMessage);

      // Check if receiver online
      const [receiverSocket] = await db.query( 'SELECT socket_id FROM users WHERE id = ?',[receiverId]);

      if (receiverSocket[0]?.socket_id) {
        io.to(`user_${receiverId}`).emit('receive_message', fullMessage);

        // Set delivered
        await db.query('UPDATE messages SET status = ? WHERE id = ?', ['delivered', messageId]);

        socket.emit('message_delivered', { messageId, conversationId });
      }

    } catch (error) {
      console.error('Send message error:', error);
      socket.emit('message_error', { message: 'Failed to send message' });
    }
  });

  // Typing Indicator
  socket.on('typing', (data) => {
    try {
      const { receiverId, conversationId } = data;

      io.to(`user_${receiverId}`).emit('user_typing', { userId: socket.userId, conversationId });

    } catch (error) {
      console.error('Typing indicator error:', error);
    }
  });

  // Stop Typing
  socket.on('stop_typing', (data) => {
    try {
      const { receiverId, conversationId } = data;

      io.to(`user_${receiverId}`).emit('user_stop_typing', { userId: socket.userId,conversationId});

    } catch (error) {
      console.error('Stop typing error:', error);
    }
  });

  // Mark Read
  socket.on('mark_read', async (data) => {
    try {
      const { conversationId, senderId } = data;
      const readerId = socket.userId;

      await db.query(
        `UPDATE messages SET status = 'read'  WHERE conversation_id = ? 
         AND receiver_id = ? AND sender_id = ? AND status != 'read'`,[conversationId, readerId, senderId]
      );

      io.to(`user_${senderId}`).emit('messages_read', { conversationId, readBy: readerId});
    } 
    catch (error) {
      console.error('Mark read error:', error);
    }
  });

};
export default messageHandler;