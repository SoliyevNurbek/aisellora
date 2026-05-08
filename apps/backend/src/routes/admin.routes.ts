import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { createSellerSchema, updateSellerPasswordSchema } from "../modules/auth/auth.schema";
import { createSellerByAdmin, deleteSellerByAdmin, updateSellerPasswordByAdmin } from "../services/auth.service";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get("/sellers", async (_req, res) => {
  const sellers = await prisma.seller.findMany({
    include: {
      businessProfile: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return res.json(sellers);
});

adminRouter.post("/sellers", async (req, res, next) => {
  try {
    const body = createSellerSchema.parse(req.body);
    const existing = await prisma.seller.findUnique({ where: { email: body.login } });

    if (existing) {
      return res.status(409).json({ message: "Login already exists" });
    }

    return res.status(201).json(
      await createSellerByAdmin({
        email: body.login,
        password: body.password,
        actor: req.auth!,
        req,
      }),
    );
  } catch (error) {
    return next(error);
  }
});

adminRouter.patch("/sellers/:id/password", async (req, res, next) => {
  try {
    const body = updateSellerPasswordSchema.parse(req.body);
    const seller = await prisma.seller.findUnique({ where: { id: req.params.id } });

    if (!seller) {
      return res.status(404).json({ message: "Seller not found" });
    }

    const updatedSeller = await updateSellerPasswordByAdmin({
      sellerId: req.params.id,
      password: body.password,
      actor: req.auth!,
      req,
    });

    return res.json(updatedSeller);
  } catch (error) {
    if (error instanceof Error && error.message === "Super admin password reset is not allowed") {
      return res.status(403).json({ message: error.message });
    }

    return next(error);
  }
});

adminRouter.delete("/sellers/:id", async (req, res, next) => {
  try {
    const seller = await prisma.seller.findUnique({ where: { id: req.params.id } });

    if (!seller) {
      return res.status(404).json({ message: "Seller not found" });
    }

    await deleteSellerByAdmin({
      sellerId: req.params.id,
      actor: req.auth!,
      req,
    });

    return res.status(204).send();
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === "Admin cannot delete their own account" ||
        error.message === "Super admin account cannot be deleted")
    ) {
      return res.status(403).json({ message: error.message });
    }

    return next(error);
  }
});
