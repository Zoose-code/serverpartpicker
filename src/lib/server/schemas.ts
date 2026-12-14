import { z } from "zod";
import { USE_CASES } from "./builds";

const productRef = z.string().min(1).max(120);
const quantity = z.number().int().min(1).max(64);
const voltage = z.number().int().refine((v) => v === 120 || v === 208 || v === 230, "inputVoltage must be 120, 208 or 230");

export const createBuildSchema = z.object({
  name: z.string().max(120).optional(),
  description: z.string().max(2000).nullable().optional(),
  useCase: z.enum(USE_CASES).optional(),
  inputVoltage: voltage.optional(),
  aiMode: z.boolean().optional(),
  items: z.array(z.object({ productId: productRef, quantity: quantity.default(1) })).max(60).optional(),
});

export const patchBuildSchema = z
  .object({
    name: z.string().max(120),
    description: z.string().max(2000).nullable(),
    useCase: z.enum(USE_CASES),
    visibility: z.enum(["UNLISTED", "PUBLIC"]),
    inputVoltage: voltage,
    aiMode: z.boolean(),
  })
  .partial();

export const addItemSchema = z.object({ productId: productRef, quantity: quantity.default(1) });

export const patchItemSchema = z.union([
  z.object({ quantity: z.number().int().min(0).max(64) }),
  z.object({ productId: productRef }),
]);

export const evaluateSchema = z.object({
  inputVoltage: voltage.default(230),
  items: z.array(z.object({ productId: productRef, quantity })).max(60),
});
