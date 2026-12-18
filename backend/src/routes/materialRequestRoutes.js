import { Router } from "express";
import {
  getAllMaterialRequests,
  getMaterialRequestById,
  submitMaterialRequestHandler,
  approveMaterialRequestHandler,
  rejectMaterialRequestHandler
} from "../controllers/materialRequestController.js";

const router = Router();

router.get("/", getAllMaterialRequests);
router.get("/:id", getMaterialRequestById);
router.post("/", submitMaterialRequestHandler);
router.post("/:id/approve", approveMaterialRequestHandler);
router.post("/:id/reject", rejectMaterialRequestHandler);

export default router;
