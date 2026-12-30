import express from "express";
import companyController from "../controllers/companyController.js";
import {
  protect,
  requireActiveUser,
  requireRole,
} from "../middleware/authMiddleware.js";
import { adminRateLimiter } from "../middleware/rateLimit.js";
import {
  validateCreateCompany,
  validateCreateInvitation,
} from "../middleware/validateCompany.js";
import { ROLES } from "../constants/roles.js";
import { validateIdParam } from "../utils/validation.js";

const router = express.Router();

const adminOnly = [
  adminRateLimiter,
  protect,
  requireActiveUser,
  requireRole(ROLES.ADMINISTRATOR),
];

router.get("/", ...adminOnly, companyController.listCompanies);
router.get("/roles", ...adminOnly, companyController.listCompanyRoles);

router.get("/invitations", ...adminOnly, companyController.listInvitations);
router.post(
  "/invitations",
  ...adminOnly,
  validateCreateInvitation,
  companyController.createInvitation,
);
router.post(
  "/invitations/:id/revoke",
  ...adminOnly,
  validateIdParam("id"),
  companyController.revokeInvitation,
);
router.delete(
  "/invitations/:id",
  ...adminOnly,
  validateIdParam("id"),
  companyController.revokeInvitation,
);

router.post(
  "/",
  ...adminOnly,
  validateCreateCompany,
  companyController.createCompany,
);
router.get("/:id", ...adminOnly, validateIdParam("id"), companyController.getCompany);
router.get(
  "/:id/members",
  ...adminOnly,
  validateIdParam("id"),
  companyController.listCompanyMembers,
);
router.get(
  "/:id/invitations",
  ...adminOnly,
  validateIdParam("id"),
  companyController.listCompanyInvitations,
);
router.post(
  "/:id/invitations",
  ...adminOnly,
  validateIdParam("id"),
  validateCreateInvitation,
  companyController.createCompanyInvitation,
);
router.patch(
  "/:id/approve",
  ...adminOnly,
  validateIdParam("id"),
  companyController.approveCompany,
);
router.patch(
  "/:id/suspend",
  ...adminOnly,
  validateIdParam("id"),
  companyController.suspendCompany,
);

export default router;
