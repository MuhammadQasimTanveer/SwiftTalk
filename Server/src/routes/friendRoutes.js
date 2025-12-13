import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import { sendFriendRequest, getFriendRequests, getFriendRequestCount,acceptFriendRequest,
  rejectFriendRequest, getFriends, removeFriend, searchUsers
} from "../controllers/friendController.js";

const router = express.Router();
router.use(authMiddleware);

// Friend Requests
router.post("/request", sendFriendRequest);
router.get("/requests", getFriendRequests);
router.get("/requests/count", getFriendRequestCount);
router.put("/accept/:requestId", acceptFriendRequest);
router.delete("/reject/:requestId", rejectFriendRequest);

router.get("/", getFriends);
router.delete("/remove/:friendId", removeFriend);
router.get("/search", searchUsers);

export default router;