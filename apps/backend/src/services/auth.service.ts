import { prisma } from "../lib/prisma";
import { comparePassword, hashPassword } from "../utils/password";
import { signJwt } from "../utils/jwt";
import { createAuditLog } from "./audit.service";
import { isSuperAdminEmail } from "./superAdmin.service";
import { ensureSellerDefaults } from "./sellerBootstrap.service";
import type { Request } from "express";

export async function registerSeller(input: {
  firstName: string;
  lastName: string;
  phone: string;
  login: string;
  password: string;
}) {
  const passwordHash = await hashPassword(input.password);
  const seller = await prisma.seller.create({
    data: {
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
      email: input.login,
      passwordHash,
      mustChangePassword: false,
      botConfig: { create: {} },
    },
  });

  await ensureSellerDefaults(seller.id);

  return {
    token: signJwt({
      userId: seller.id,
      sellerId: seller.id,
      email: seller.email,
      role: seller.role,
      mustChangePassword: seller.mustChangePassword,
    }),
    seller: {
      id: seller.id,
      email: seller.email,
      role: seller.role,
      mustChangePassword: seller.mustChangePassword,
    },
  };
}

export async function loginSeller(login: string, password: string, req?: Request) {
  const seller = await prisma.seller.findUnique({ where: { email: login } });

  if (!seller) {
    await createAuditLog({
      action: "auth.login_failed",
      targetType: "seller",
      sellerId: null,
      metadata: { login, reason: "seller_not_found" },
      req,
    });
    return null;
  }

  const valid = await comparePassword(password, seller.passwordHash);
  if (!valid) {
    await createAuditLog({
      actor: {
        userId: seller.id,
        email: seller.email,
        role: seller.role,
      },
      action: "auth.login_failed",
      targetType: "seller",
      targetId: seller.id,
      sellerId: seller.role === "SELLER" ? seller.id : null,
      metadata: { login, reason: "invalid_password" },
      req,
    });
    return null;
  }

  await createAuditLog({
    actor: {
      userId: seller.id,
      email: seller.email,
      role: seller.role,
    },
    action: "auth.login_success",
    targetType: "seller",
    targetId: seller.id,
    sellerId: seller.role === "SELLER" ? seller.id : null,
    req,
  });

  return {
    token: signJwt({
      userId: seller.id,
      email: seller.email,
      role: seller.role,
      sellerId: seller.role === "SELLER" ? seller.id : undefined,
      mustChangePassword: seller.mustChangePassword,
    }),
    seller: {
      id: seller.id,
      email: seller.email,
      role: seller.role,
      mustChangePassword: seller.mustChangePassword,
    },
  };
}

export async function createSellerByAdmin(input: {
  email: string;
  password: string;
  actor: {
    userId: string;
    email: string;
    role: "ADMIN" | "SELLER";
  };
  req?: Request;
}) {
  const passwordHash = await hashPassword(input.password);
  const seller = await prisma.seller.create({
    data: {
      email: input.email,
      passwordHash,
      role: "SELLER",
      mustChangePassword: true,
      botConfig: { create: {} },
    },
  });

  await ensureSellerDefaults(seller.id);

  await createAuditLog({
    actor: input.actor,
    action: "admin.seller_created",
    targetType: "seller",
    targetId: seller.id,
    sellerId: seller.id,
    metadata: { email: seller.email, mustChangePassword: true },
    req: input.req,
  });

  return {
    id: seller.id,
    email: seller.email,
    role: seller.role,
    mustChangePassword: seller.mustChangePassword,
  };
}

export async function updateSellerPasswordByAdmin(input: {
  sellerId: string;
  password: string;
  actor: {
    userId: string;
    email: string;
    role: "ADMIN" | "SELLER";
  };
  req?: Request;
}) {
  const targetSeller = await prisma.seller.findUnique({
    where: { id: input.sellerId },
  });

  if (!targetSeller) {
    return null;
  }

  if (isSuperAdminEmail(targetSeller.email) && targetSeller.email !== input.actor.email) {
    throw new Error("Super admin password reset is not allowed");
  }

  const passwordHash = await hashPassword(input.password);
  const seller = await prisma.seller.update({
    where: { id: input.sellerId },
    data: {
      passwordHash,
      mustChangePassword: true,
    },
    select: {
      id: true,
      email: true,
      role: true,
      mustChangePassword: true,
    },
  });

  await createAuditLog({
    actor: input.actor,
    action: "admin.seller_password_reset",
    targetType: "seller",
    targetId: seller.id,
    sellerId: seller.id,
    metadata: { email: seller.email, mustChangePassword: true },
    req: input.req,
  });

  return seller;
}

export async function deleteSellerByAdmin(input: {
  sellerId: string;
  actor: {
    userId: string;
    email: string;
    role: "ADMIN" | "SELLER";
  };
  req?: Request;
}) {
  const targetSeller = await prisma.seller.findUnique({
    where: { id: input.sellerId },
    select: {
      id: true,
      email: true,
      role: true,
    },
  });

  if (!targetSeller) {
    return null;
  }

  if (targetSeller.id === input.actor.userId) {
    throw new Error("Admin cannot delete their own account");
  }

  if (isSuperAdminEmail(targetSeller.email)) {
    throw new Error("Super admin account cannot be deleted");
  }

  await prisma.seller.delete({
    where: { id: input.sellerId },
  });

  await createAuditLog({
    actor: input.actor,
    action: "admin.seller_deleted",
    targetType: "seller",
    targetId: targetSeller.id,
    sellerId: targetSeller.role === "SELLER" ? targetSeller.id : null,
    metadata: { email: targetSeller.email, role: targetSeller.role },
    req: input.req,
  });

  return { id: targetSeller.id };
}

export async function changePassword(input: {
  userId: string;
  oldPassword?: string;
  newPassword: string;
  req?: Request;
}) {
  const seller = await prisma.seller.findUnique({
    where: { id: input.userId },
  });

  if (!seller) {
    return null;
  }

  if (!seller.mustChangePassword) {
    const valid = await comparePassword(input.oldPassword ?? "", seller.passwordHash);
    if (!valid) {
      return false;
    }
  }

  const passwordHash = await hashPassword(input.newPassword);
  const updatedSeller = await prisma.seller.update({
    where: { id: input.userId },
    data: {
      passwordHash,
      mustChangePassword: false,
    },
  });

  await createAuditLog({
    actor: {
      userId: updatedSeller.id,
      email: updatedSeller.email,
      role: updatedSeller.role,
    },
    action: "auth.password_changed",
    targetType: "seller",
    targetId: updatedSeller.id,
    sellerId: updatedSeller.role === "SELLER" ? updatedSeller.id : null,
    req: input.req,
  });

  return {
    token: signJwt({
      userId: updatedSeller.id,
      email: updatedSeller.email,
      role: updatedSeller.role,
      sellerId: updatedSeller.role === "SELLER" ? updatedSeller.id : undefined,
      mustChangePassword: false,
    }),
    seller: {
      id: updatedSeller.id,
      email: updatedSeller.email,
      role: updatedSeller.role,
      mustChangePassword: updatedSeller.mustChangePassword,
    },
  };
}
