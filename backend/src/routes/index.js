import { Router } from "express";
import departmentRoutes from "./departmentRoutes.js";
import employeeRoutes from "./employeeRoutes.js";
import projectRoutes from "./projectRoutes.js";

const router = Router();

router.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Wamma Construction API is running",
    timestamp: new Date().toISOString()
  });
});

router.use("/departments", departmentRoutes);
router.use("/employees", employeeRoutes);
router.use("/projects", projectRoutes);

export default router;
