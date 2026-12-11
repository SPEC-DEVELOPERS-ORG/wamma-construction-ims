import express from "express";

import {
  login,
  selectCompany,
  acceptInvitation,
  getMe,
  logout,
} from "../controllers/authController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/login", login);
router.post("/accept-invitation", acceptInvitation);

router.post("/select-company", protect, selectCompany);

router.get("/me", protect, getMe);
router.post("/logout", protect, logout);

export default router;
