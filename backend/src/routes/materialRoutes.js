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

const router = Router();

router.use(protect, requireCompany);

router.get("/low-stock", requirePermission("inventory:read"), getLowStockMaterials);
router.get("/", requirePermission("inventory:read"), getAllMaterials);
router.get("/:id", requirePermission("inventory:read"), getMaterialById);
router.post("/", requirePermission("inventory:manage"), createMaterialHandler);
router.put("/:id", requirePermission("inventory:manage"), updateMaterialHandler);
router.delete("/:id", requirePermission("inventory:manage"), deleteMaterialHandler);

router.get("/:id/movements", requirePermission("inventory:read"), getMaterialMovements);
router.post("/:id/stock", requirePermission("inventory:manage"), createStockMovementHandler);
router.post("/:id/transfer", requirePermission("inventory:manage"), transferStockHandler);

export default router;
