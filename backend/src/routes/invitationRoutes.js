import express from "express";
import companyController from "../controllers/companyController.js";
import {
  protect,
  requireActiveUser,
  requireRole,
} from "../middleware/authMiddleware.js";
import { adminRateLimiter } from "../middleware/rateLimit.js";
import { validateCreateInvitation } from "../middleware/validateCompany.js";
import { ROLES } from "../constants/roles.js";
import { validateIdParam } from "../utils/validation.js";

const router = express.Router();

const adminOnly = [
  adminRateLimiter,
  protect,
  requireActiveUser,
  requireRole(ROLES.ADMINISTRATOR),
];

router.get("/", ...adminOnly, companyController.listInvitations);
router.post(
  "/",
  ...adminOnly,
  validateCreateInvitation,
  companyController.createInvitation,
);
router.get(
  "/:id",
  ...adminOnly,
  validateIdParam("id"),
  companyController.getInvitation,
);
router.post(
  "/:id/revoke",
  ...adminOnly,
  validateIdParam("id"),
  companyController.revokeInvitation,
);
router.patch(
  "/:id/revoke",
  ...adminOnly,
  validateIdParam("id"),
  companyController.revokeInvitation,
);
router.delete(
  "/:id",
  ...adminOnly,
  validateIdParam("id"),
  companyController.revokeInvitation,
);

export default router;
