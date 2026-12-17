import { Router } from "express";
import authRoutes from "./authRoutes.js";
import departmentRoutes from "./departmentRoutes.js";
import employeeRoutes from "./employeeRoutes.js";
import projectRoutes from "./projectRoutes.js";
import milestoneRoutes from "./milestoneRoutes.js";
import taskRoutes from "./taskRoutes.js";
import attendanceRoutes from "./attendanceRoutes.js";
import healthRoutes from "./health.routes.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/departments", departmentRoutes);
router.use("/employees", employeeRoutes);
router.use("/projects", projectRoutes);
router.use("/milestones", milestoneRoutes);
router.use("/tasks", taskRoutes);
router.use("/attendance", attendanceRoutes);

export default router;
