import {db} from '../config/db.js';
import { getIO } from '../config/socket.js';

// Send Friend Request
export const sendFriendRequest = async (req, res) => {
  try {
    const userId = req.user.id;
    const { friendId } = req.body;

    if (!friendId) {
      return res.status(400).json({ success: false, message: 'Friend ID is required' });
    }

    if (userId === friendId) {
      return res.status(400).json({ success: false, message: 'Cannot send friend request to yourself' });
    }

    const [friendExists] = await db.query('SELECT id FROM users WHERE id = ?', [friendId]);
    if (friendExists.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const [existingFriendship] = await db.query(
      `SELECT * FROM friendships 
       WHERE (user_id = ? AND friend_id = ?) 
       OR (user_id = ? AND friend_id = ?)`,
      [userId, friendId, friendId, userId]
    );

    if (existingFriendship.length > 0) {
      const status = existingFriendship[0].status;

      if (status === 'accepted') {
        return res.status(409).json({ success: false, message: 'Already friends' });
      } else if (status === 'pending') {
        return res.status(409).json({ success: false, message: 'Friend request already sent' });
      }
    }

    await db.query(
      'INSERT INTO friendships (user_id, friend_id, status) VALUES (?, ?, ?)',
      [userId, friendId, 'pending']
    );

    const [senderInfo] = await db.query(
      'SELECT id, name, email FROM users WHERE id = ?',
      [userId]
    );

    try {
      const io = getIO();
      io.to(`user_${friendId}`).emit('friend_request_received', {
        from: senderInfo[0],
        message: `${senderInfo[0].name} sent you a friend request`,
      });
    } catch (socketError) {
      console.log('Socket notification failed:', socketError);
    }

    res.status(201).json({ success: true, message: 'Friend request sent successfully' });

  } catch (error) {
    console.error('Send friend request error:', error);
    res.status(500).json({ success: false, message: 'Failed to send friend request' });
  }
};

// Get Friend Requests (Pending)
export const getFriendRequests = async (req, res) => {
  try {
    const userId = req.user.id;

    const [requests] = await db.query(
      `SELECT 
        f.id as request_id,
        f.created_at,
        u.id as user_id,
        u.name,
        u.email,
        u.profile_picture,
        u.is_online
      FROM friendships f
      JOIN users u ON f.user_id = u.id
      WHERE f.friend_id = ? AND f.status = 'pending'
      ORDER BY f.created_at DESC`,
      [userId]
    );

    res.status(200).json({
      success: true,
      requests,
      count: requests.length,
    });

  } catch (error) {
    console.error('Get friend requests error:', error);
    res.status(500).json({ success: false, message: 'Failed to get friend requests' });
  }
};

// Accept Friend Request
export const acceptFriendRequest = async (req, res) => {
  try {
    const userId = req.user.id;
    const { requestId } = req.params;

    const [request] = await db.query(
      'SELECT * FROM friendships WHERE id = ? AND friend_id = ? AND status = ?',
      [requestId, userId, 'pending']
    );

    if (request.length === 0) {
      return res.status(404).json({ success: false, message: 'Friend request not found' });
    }

    await db.query(
      'UPDATE friendships SET status = ?, updated_at = NOW() WHERE id = ?',
      ['accepted', requestId]
    );

    const [userInfo] = await db.query(
      'SELECT id, name, email FROM users WHERE id = ?',
      [userId]
    );

    try {
      const io = getIO();
      io.to(`user_${request[0].user_id}`).emit('friend_request_accepted', {
        by: userInfo[0],
        message: `${userInfo[0].name} accepted your friend request`,
      });
    } catch (socketError) {
      console.log('Socket notification failed:', socketError);
    }

    res.status(200).json({ success: true, message: 'Friend request accepted' });

  } catch (error) {
    console.error('Accept friend request error:', error);
    res.status(500).json({ success: false, message: 'Failed to accept friend request' });
  }
};

// Reject Friend Request
export const rejectFriendRequest = async (req, res) => {
  try {
    const userId = req.user.id;
    const { requestId } = req.params;

    const [request] = await db.query(
      'SELECT * FROM friendships WHERE id = ? AND friend_id = ? AND status = ?',
      [requestId, userId, 'pending']
    );

    if (request.length === 0) {
      return res.status(404).json({ success: false, message: 'Friend request not found' });
    }

    await db.query('DELETE FROM friendships WHERE id = ?', [requestId]);

    res.status(200).json({ success: true, message: 'Friend request rejected' });

  } catch (error) {
    console.error('Reject friend request error:', error);
    res.status(500).json({ success: false, message: 'Failed to reject friend request' });
  }
};

// Get All Friends
export const getFriends = async (req, res) => {
  try {
    const userId = req.user.id;

    const [friends] = await db.query(
      `SELECT 
        u.id,
        u.name,
        u.email,
        u.profile_picture,
        u.is_online,
        u.last_seen
      FROM friendships f
      JOIN users u ON (
        CASE 
          WHEN f.user_id = ? THEN f.friend_id = u.id
          ELSE f.user_id = u.id
        END
      )
      WHERE (f.user_id = ? OR f.friend_id = ?) 
      AND f.status = 'accepted'
      ORDER BY u.is_online DESC, u.name ASC`,
      [userId, userId, userId]
    );

    res.status(200).json({ success: true, friends });

  } catch (error) {
    console.error('Get friends error:', error);
    res.status(500).json({ success: false, message: 'Failed to get friends' });
  }
};

// Remove Friend
export const removeFriend = async (req, res) => {
  try {
    const userId = req.user.id;
    const { friendId } = req.params;

    const [result] = await db.query(
      `DELETE FROM friendships 
       WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))
       AND status = 'accepted'`,
      [userId, friendId, friendId, userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Friendship not found' });
    }

    try {
      const io = getIO();
      io.to(`user_${friendId}`).emit('friend_removed', {
        by: userId,
        message: 'Someone removed you from their friends',
      });
    } catch (socketError) {
      console.log('Socket notification failed:', socketError);
    }

    res.status(200).json({ success: true, message: 'Friend removed successfully' });

  } catch (error) {
    console.error('Remove friend error:', error);
    res.status(500).json({ success: false, message: 'Failed to remove friend' });
  }
};

// Search Users
export const searchUsers = async (req, res) => {
  try {
    const userId = req.user.id;
    const { query } = req.query;

    const searchTerm = query?.trim()?.length > 0 ? `%${query}%` : '%';

    const [users] = await db.query(
      `SELECT 
        u.id,
        u.name,
        u.email,
        u.profile_picture
      FROM users u
      WHERE u.id != ? 
      AND (u.name LIKE ? OR u.email LIKE ?)
      AND u.id NOT IN (
        SELECT 
          CASE 
            WHEN user_id = ? THEN friend_id
            ELSE user_id
          END as friend_id
        FROM friendships
        WHERE (user_id = ? OR friend_id = ?)
        AND status IN ('accepted', 'pending')
      )
      ORDER BY u.name ASC
      LIMIT 20`,
      [userId, searchTerm, searchTerm, userId, userId, userId]
    );

    res.status(200).json({ success: true, users });

  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({ success: false, message: 'Failed to search users' });
  }
};

// Get Friend Request Count
export const getFriendRequestCount = async (req, res) => {
  try {
    const userId = req.user.id;

    const [result] = await db.query(
      `SELECT COUNT(*) as count 
       FROM friendships 
       WHERE friend_id = ? AND status = 'pending'`,
      [userId]
    );

    res.status(200).json({
      success: true,
      count: result[0].count,
    });

  } catch (error) {
    console.error('Get request count error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get request count',
    });
  }
};
