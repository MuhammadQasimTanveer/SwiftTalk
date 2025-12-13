import { db } from "../config/db.js";

// Get or Create Conversation
export const getOrCreateConversation = async (req, res) => {
  try {
    const userId = req.user.id;
    const { friendId } = req.body;

    if (!friendId) {
      return res.status(400).json({ success: false, message: 'Friend ID is required',});
    }

    // Check if they are friends
    const [friendship] = await db.query(
      `SELECT * FROM friendships 
       WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))
       AND status = 'accepted'`,
      [userId, friendId, friendId, userId]
    );

    if (friendship.length === 0) {
      return res.status(403).json({ success: false,message: 'You must be friends to start a conversation',});
    }

    // Check if conversation exists
    const [existingConversation] = await db.query(
      `SELECT * FROM conversations 
       WHERE (user1_id = ? AND user2_id = ?) 
       OR (user1_id = ? AND user2_id = ?)`,
      [userId, friendId, friendId, userId]
    );

    if (existingConversation.length > 0) {
      return res.status(200).json({ success: true, conversation: existingConversation[0],});
    }

    // Create new conversation
    const [result] = await db.query(
      'INSERT INTO conversations (user1_id, user2_id) VALUES (?, ?)', [userId, friendId]
    );

    const [newConversation] = await db.query(
      'SELECT * FROM conversations WHERE id = ?', [result.insertId]
    );

    res.status(201).json({ success: true, conversation: newConversation[0], });

  } catch (error) {
    console.error('Get/Create conversation error:', error);
    res.status(500).json({ success: false, message: 'Failed to get/create conversation',});
  }
};

// Get All Conversations
export const getAllConversations = async (req, res) => {
  try {
    const userId = req.user.id;

    const [conversations] = await db.query(
      `SELECT 
        c.id as conversation_id,
        c.last_message,
        c.last_message_time,
        CASE 
          WHEN c.user1_id = ? THEN c.user2_id
          ELSE c.user1_id
        END as friend_id,
        u.name as friend_name,
        u.email as friend_email,
        u.is_online,
        u.profile_picture,
        (SELECT COUNT(*) 
         FROM messages 
         WHERE conversation_id = c.id 
         AND receiver_id = ? 
         AND status != 'read') as unread_count
      FROM conversations c
      JOIN users u ON (
        CASE 
          WHEN c.user1_id = ? THEN c.user2_id = u.id
          ELSE c.user1_id = u.id
        END
      )
      WHERE c.user1_id = ? OR c.user2_id = ?
      ORDER BY c.last_message_time DESC`,
      [userId, userId, userId, userId, userId]
    );

    res.status(200).json({ success: true, conversations: conversations, });

  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ success: false, message: 'Failed to get conversations',});
  }
};