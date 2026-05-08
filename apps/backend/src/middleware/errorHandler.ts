import { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { logger } from "../lib/logger";

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      message: "Validation failed",
      issues: error.flatten(),
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
    logger.error({ error }, "Database schema is missing required tables");

    return res.status(503).json({
      message: "Database schema is not initialized. Run Prisma migrations for the backend.",
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2022") {
    logger.error({ error }, "Database schema is missing required columns");

    return res.status(503).json({
      message: "Database schema is out of sync. Run Prisma migrations for the backend.",
    });
  }

  logger.error({ error }, "Unhandled error");

  return res.status(500).json({
    message: "Internal server error",
  });
}
