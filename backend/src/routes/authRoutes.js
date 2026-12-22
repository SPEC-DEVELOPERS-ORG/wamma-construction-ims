import express from "express";
import {
  register,
  login,
  getMe,
  changePassword,
  getRoles,
  listUsers,
  createUserByAdmin,
  updateUserRole,
  updateUserStatus,
  selectCompany,
  acceptInvitation,
  logout,
} from "../controllers/authController.js";
import {
  protect,
  requireActiveUser,
  requireRole,
} from "../middleware/authMiddleware.js";
import { adminRateLimiter, authRateLimiter } from "../middleware/rateLimit.js";
import {
  validateRegister,
  validateLogin,
  validateChangePassword,
  validateSelectCompany,
  validateAcceptInvitation,
  validateAdminCreateUser,
  validateAdminUpdateRole,
  validateAdminUpdateStatus,
} from "../middleware/validateAuth.js";
import { ROLES } from "../constants/roles.js";
import { validateIdParam } from "../utils/validation.js";

const router = express.Router();

// Public authentication endpoints (strictly rate-limited)
router.post("/register", authRateLimiter, validateRegister, register);
router.post("/login", authRateLimiter, validateLogin, login);
router.post(
  "/accept-invitation",
  authRateLimiter,
  validateAcceptInvitation,
  acceptInvitation,
);

// Protected authentication & session endpoints
router.get("/me", protect, getMe);
router.patch(
  "/me/password",
  authRateLimiter,
  protect,
  validateChangePassword,
  changePassword,
);
router.get("/roles", protect, getRoles);
router.post("/select-company", protect, validateSelectCompany, selectCompany);
router.post("/logout", protect, logout);

// Administrator-only user & role management (live DB active/role verification)
router.get(
  "/users",
  adminRateLimiter,
  protect,
  requireActiveUser,
  requireRole(ROLES.ADMINISTRATOR),
  listUsers,
);
router.post(
  "/users",
  adminRateLimiter,
  protect,
  requireActiveUser,
  requireRole(ROLES.ADMINISTRATOR),
  validateAdminCreateUser,
  createUserByAdmin,
);
router.patch(
  "/users/:id/role",
  adminRateLimiter,
  protect,
  requireActiveUser,
  requireRole(ROLES.ADMINISTRATOR),
  validateIdParam("id"),
  validateAdminUpdateRole,
  updateUserRole,
);
router.patch(
  "/users/:id/status",
  adminRateLimiter,
  protect,
  requireActiveUser,
  requireRole(ROLES.ADMINISTRATOR),
  validateIdParam("id"),
  validateAdminUpdateStatus,
  updateUserStatus,
);

export default router;
