import express from "express";
import {
  register,
  login,
  getMe,
  changePassword,
  getRoles,
  selectCompany,
  acceptInvitation,
  logout,
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import {
  validateRegister,
  validateLogin,
  validateChangePassword,
  validateSelectCompany,
  validateAcceptInvitation,
} from "../middleware/validateAuth.js";

const router = express.Router();

// Public authentication endpoints
router.post("/register", validateRegister, register);
router.post("/login", validateLogin, login);
router.post("/accept-invitation", validateAcceptInvitation, acceptInvitation);

// Protected authentication & session endpoints
router.get("/me", protect, getMe);
router.patch("/me/password", protect, validateChangePassword, changePassword);
router.get("/roles", protect, getRoles);
router.post("/select-company", protect, validateSelectCompany, selectCompany);
router.post("/logout", protect, logout);

export default router;
