import { Router } from "express";
import {
  getAllMaterials,
  getLowStockMaterials,
  getMaterialById,
  createMaterialHandler,
  updateMaterialHandler,
  deleteMaterialHandler,
  getMaterialMovements,
  createStockMovementHandler
} from "../controllers/materialController.js";

const router = Router();

router.get("/low-stock", getLowStockMaterials);
router.get("/", getAllMaterials);
router.get("/:id", getMaterialById);
router.post("/", createMaterialHandler);
router.put("/:id", updateMaterialHandler);
router.delete("/:id", deleteMaterialHandler);

router.get("/:id/movements", getMaterialMovements);
router.post("/:id/stock", createStockMovementHandler);

export default router;
