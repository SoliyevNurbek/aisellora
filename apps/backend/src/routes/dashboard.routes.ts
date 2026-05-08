import { Router } from "express";
import { requireAuth, requireSeller } from "../middleware/auth";
import { getDashboardMetrics } from "../services/dashboard.service";

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth, requireSeller);

dashboardRouter.get("/", async (req, res) => {
  const sellerId = req.auth?.sellerId;

  if (!sellerId) {
    return res.status(403).json({ message: "Seller access required" });
  }

  return res.json(await getDashboardMetrics(sellerId));
});
