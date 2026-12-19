import { PrismaClient } from "@prisma/client";
import "./config.js";

/** Cliente único de Prisma para todo el proceso. */
export const prisma = new PrismaClient();
