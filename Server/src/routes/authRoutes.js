import express from "express";
import { getCurrentUser, logout, login, signup,updateName, deleteAccount,changePassword } from '../controllers/authController.js';
import authMiddleware from "../middleware/authmiddleware.js";

const router = express.Router();

router.post("/signup",signup);
router.post("/login", login);

router.get("/me", authMiddleware, getCurrentUser);
router.post("/logout", authMiddleware, logout);
router.put('/update-name', authMiddleware, updateName);
router.put('/change-password', authMiddleware, changePassword);
router.delete('/delete-account', authMiddleware, deleteAccount);

export default router;