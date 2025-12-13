import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../config/db.js";

export const signup = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const [existingUser] = await db.query("SELECT * FROM users WHERE email = ?", [email]);
    if (existingUser.length > 0) {
      return res.status(409).json({ success: false, message: "Email already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const [result] = await db.query(
      "INSERT INTO users (name, email, password) VALUES (?, ?, ?)", [name, email, hashedPassword]
    );

    const [newUser] = await db.query(
      "SELECT id, name, email, profile_picture, is_online, created_at FROM users WHERE id = ?", [result.insertId]
    );

    const token = jwt.sign(
      { id: newUser[0].id, email: newUser[0].email },  process.env.JWT_SECRET, { expiresIn: "7d" }
    );

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      token,
      user: newUser[0],
    });
  }
  catch (error) {
    console.error("Signup error:", error);
    res.status(500).json({ success: false, message: "Server error during signup" });
  }
}

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const [users] = await db.query("SELECT * FROM users WHERE email = ?", [email]);
    if (users.length === 0) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    const user = users[0];

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    await db.query("UPDATE users SET is_online = TRUE WHERE id = ?", [user.id]);

    const token = jwt.sign(
      { id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: "7d" }
    );

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: userWithoutPassword,
    });
  }
  catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ success: false, message: "Server error during login" });
  }
};

export const getCurrentUser = async (req, res) => {
  try {
    const [users] = await db.query(
      "SELECT id, name, email, profile_picture, is_online, created_at FROM users WHERE id = ?", [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    res.status(200).json({ success: true, user: users[0] });
  }
  catch (error) {
    console.error("Get user error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const logout = async (req, res) => {
  try {
    await db.query(
      "UPDATE users SET is_online = FALSE, last_seen = NOW() WHERE id = ?", [req.user.id]
    );

    res.status(200).json({ success: true, message: "Logout successful" });
  }
  catch (error) {
    console.error("Logout error:", error);
    res.status(500).json({ success: false, message: "Server error during logout" });
  }
};

// Update Profile Name
export const updateName = async (req, res) => {
  try {
    const userId = req.user.id;
    const { name } = req.body;

    if (!name || name.trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Name must be at least 2 characters'});
    }

    await db.query('UPDATE users SET name = ? WHERE id = ?',[name.trim(), userId]);

    // Get updated user
    const [user] = await db.query(
      'SELECT id, name, email, profile_picture, is_online, created_at FROM users WHERE id = ?',
      [userId]
    );

    res.status(200).json({
      success: true,
      message: 'Name updated successfully',
      user: user[0]
    });

  } catch (error) {
    console.error('Update name error:', error);
    res.status(500).json({ success: false, message: 'Failed to update name' });
  }
};


// Change Password
export const changePassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    if (newPassword.length < 6) {
      return res.status(400).json({success: false,message: 'New password must be at least 6 characters'});
    }

    // Get current password
    const [users] = await db.query( 'SELECT password FROM users WHERE id = ?',[userId]);
    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, users[0].password);

    if (!isValid) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect'});
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    // Update password
    await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId]);

    res.status(200).json({ success: true, message: 'Password changed successfully' });

  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ success: false, message: 'Failed to change password'});
  }
};

// Delete Account
export const deleteAccount = async (req, res) => {
  try {
    const userId = req.user.id;

    // Delete user (CASCADE will handle related data)
    await db.query('DELETE FROM users WHERE id = ?', [userId]);

    res.status(200).json({ success: true, message: 'Account deleted successfully'});

  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete account' });
  }
};