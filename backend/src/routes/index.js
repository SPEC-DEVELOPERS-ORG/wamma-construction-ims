import { Router } from "express";
import authRoutes from "./authRoutes.js";
import departmentRoutes from "./departmentRoutes.js";
import employeeRoutes from "./employeeRoutes.js";
import projectRoutes from "./projectRoutes.js";
import milestoneRoutes from "./milestoneRoutes.js";
import taskRoutes from "./taskRoutes.js";
import attendanceRoutes from "./attendanceRoutes.js";
import healthRoutes from "./health.routes.js";
import supplierRoutes from "./supplierRoutes.js";
import materialRoutes from "./materialRoutes.js";
import purchaseOrderRoutes from "./purchaseOrderRoutes.js";
import materialRequestRoutes from "./materialRequestRoutes.js";
import financeRoutes from "./financeRoutes.js";
import dashboardRoutes from "./dashboardRoutes.js";
import companyRoutes from "./companyRoutes.js";
import invitationRoutes from "./invitationRoutes.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/departments", departmentRoutes);
router.use("/employees", employeeRoutes);
router.use("/projects", projectRoutes);
router.use("/milestones", milestoneRoutes);
router.use("/tasks", taskRoutes);
router.use("/attendance", attendanceRoutes);
router.use("/suppliers", supplierRoutes);
router.use("/materials", materialRoutes);
router.use("/purchase-orders", purchaseOrderRoutes);
router.use("/material-requests", materialRequestRoutes);
router.use("/finance", financeRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/companies", companyRoutes);
router.use("/invitations", invitationRoutes);

export default router;
