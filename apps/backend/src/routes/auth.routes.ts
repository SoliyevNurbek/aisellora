import { Router } from "express";
import { prisma } from "../lib/prisma";
import { changePasswordSchema, loginSchema, registerSchema } from "../modules/auth/auth.schema";
import { changePassword, loginSeller, registerSeller } from "../services/auth.service";
import { requireAuth } from "../middleware/auth";

export const authRouter = Router();

authRouter.post("/register", async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const existing = await prisma.seller.findUnique({ where: { email: body.login } });

    if (existing) {
      return res.status(409).json({ message: "Login already exists" });
    }

    return res.status(201).json(
      await registerSeller({
        firstName: body.firstName,
        lastName: body.lastName,
        phone: body.phone,
        login: body.login,
        password: body.password,
      }),
    );
  } catch (error) {
    return next(error);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const result = await loginSeller(body.login, body.password, req);

    if (!result) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    return res.json(result);
  } catch (error) {
    return next(error);
  }
});

authRouter.post("/change-password", requireAuth, async (req, res, next) => {
  try {
    const body = changePasswordSchema.parse(req.body);
    const result = await changePassword({
      userId: req.auth!.userId,
      oldPassword: body.oldPassword,
      newPassword: body.newPassword,
      req,
    });

    if (result === null) {
      return res.status(404).json({ message: "User not found" });
    }

    if (result === false) {
      return res.status(401).json({ message: "Current password is incorrect" });
    }

    return res.json(result);
  } catch (error) {
    return next(error);
  }
});
