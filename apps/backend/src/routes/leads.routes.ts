import { Router } from "express";
import { requireAuth, requireSeller } from "../middleware/auth";
import { prisma } from "../lib/prisma";

export const leadsRouter = Router();

leadsRouter.use(requireAuth, requireSeller);

leadsRouter.get("/", async (req, res) => {
  const leads = await prisma.lead.findMany({
    where: { sellerId: req.auth!.sellerId },
    include: { customer: true },
    orderBy: [{ score: "desc" }, { updatedAt: "desc" }],
  });

  return res.json(leads);
});
