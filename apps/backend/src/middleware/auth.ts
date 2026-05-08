import { NextFunction, Request, Response } from "express";
import { verifyJwt } from "../utils/jwt";

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;

  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const payload = verifyJwt(header.slice(7));
    req.auth = payload;
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  if (req.auth.role !== "ADMIN") {
    return res.status(403).json({ message: "Admin access required" });
  }

  return next();
}

export function requireSeller(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  if (req.auth.role !== "SELLER" || !req.auth.sellerId) {
    return res.status(403).json({ message: "Seller access required" });
  }

  if (req.auth.mustChangePassword) {
    return res.status(403).json({
      message: "Password change required",
      code: "PASSWORD_CHANGE_REQUIRED",
    });
  }

  return next();
}

export function requirePasswordChangeCompleted(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  if (req.auth.mustChangePassword) {
    return res.status(403).json({
      message: "Password change required",
      code: "PASSWORD_CHANGE_REQUIRED",
    });
  }

  return next();
}
