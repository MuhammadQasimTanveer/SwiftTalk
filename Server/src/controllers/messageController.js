import { db } from "../config/db.js";

// Get Messages (Chat History)
export const getMessages = async (req, res) => {
  try {
    const userId = req.user.id;
    const { conversationId } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    // Verify user is part of conversation
    const [conversation] = await db.query(
      'SELECT * FROM conversations WHERE id = ? AND (user1_id = ? OR user2_id = ?)',
      [conversationId, userId, userId]
    );

    if (conversation.length === 0) {
      return res.status(403).json({ success: false,message: 'Unauthorized access to conversation',});
    }

    // Get messages with pagination
    const [messages] = await db.query(
      `SELECT 
        m.id,
        m.conversation_id,
        m.sender_id,
        m.receiver_id,
        m.message,
        m.status,
        m.created_at,
        s.name as sender_name
      FROM messages m
      JOIN users s ON m.sender_id = s.id
      WHERE m.conversation_id = ?
      ORDER BY m.created_at DESC
      LIMIT ? OFFSET ?`,
      [conversationId, parseInt(limit), parseInt(offset)]
    );

    // Reverse for correct order (oldest first)
    messages.reverse();

    res.status(200).json({ success: true, messages: messages, });

  } 
  catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ success: false, message: 'Failed to get messages', });
  }
};

// Mark Messages as Read
export const markAsRead = async (req, res) => {
  try {
    const userId = req.user.id;
    const { conversationId } = req.params;

    // Update unread messages to read
    await db.query(
      `UPDATE messages 
       SET status = 'read' 
       WHERE conversation_id = ? 
       AND receiver_id = ? 
       AND status != 'read'`,
      [conversationId, userId]
    );

    res.status(200).json({ success: true, message: 'Messages marked as read',});

  } 
  catch (error) {
    console.error('Mark as read error:', error);
    res.status(500).json({ success: false, message: 'Failed to mark messages as read',});
  }
};