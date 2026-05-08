import { Request } from "express";
import { Prisma, SellerRole } from "@prisma/client";
import { prisma } from "../lib/prisma";

type AuditActor = {
  userId?: string;
  email?: string;
  role?: SellerRole;
};

type CreateAuditLogInput = {
  actor?: AuditActor;
  action: string;
  targetType: string;
  targetId?: string | null;
  sellerId?: string | null;
  metadata?: Prisma.InputJsonValue | null;
  req?: Request;
};

function extractIp(req?: Request) {
  const forwarded = req?.headers["x-forwarded-for"];

  if (typeof forwarded === "string") {
    return forwarded.split(",")[0]?.trim() ?? req?.ip ?? null;
  }

  return req?.ip ?? null;
}

export async function createAuditLog(input: CreateAuditLogInput) {
  return prisma.auditLog.create({
    data: {
      actorUserId: input.actor?.userId,
      actorEmail: input.actor?.email,
      actorRole: input.actor?.role,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId ?? null,
      sellerId: input.sellerId ?? null,
      metadata: input.metadata ?? undefined,
      ipAddress: extractIp(input.req),
      userAgent: input.req?.headers["user-agent"] ?? null,
    },
  });
}
