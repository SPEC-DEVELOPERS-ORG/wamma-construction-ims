import { Router } from "express";
import {
  getAllMaterials,
  getLowStockMaterials,
  getMaterialById,
  createMaterialHandler,
  updateMaterialHandler,
  deleteMaterialHandler,
  getMaterialMovements,
  createStockMovementHandler,
  transferStockHandler
} from "../controllers/materialController.js";
import { protect, requireCompany, requirePermission } from "../middleware/authMiddleware.js";
import { requireBody } from "../middleware/validateWorkforce.js";
import { validateIdParam } from "../utils/validation.js";

const router = Router();

router.use(protect, requireCompany);

router.get("/low-stock", requirePermission("inventory:read"), getLowStockMaterials);
router.get("/", requirePermission("inventory:read"), getAllMaterials);
router.get("/:id", validateIdParam("id"), requirePermission("inventory:read"), getMaterialById);
router.post("/", requirePermission("inventory:manage"), requireBody(), createMaterialHandler);
router.put("/:id", validateIdParam("id"), requirePermission("inventory:manage"), requireBody({ nonEmpty: true }), updateMaterialHandler);
router.delete("/:id", validateIdParam("id"), requirePermission("inventory:manage"), deleteMaterialHandler);

router.get("/:id/movements", validateIdParam("id"), requirePermission("inventory:read"), getMaterialMovements);
router.post("/:id/stock", validateIdParam("id"), requirePermission("inventory:manage"), requireBody(), createStockMovementHandler);
router.post("/:id/transfer", validateIdParam("id"), requirePermission("inventory:manage"), requireBody(), transferStockHandler);

export default router;
