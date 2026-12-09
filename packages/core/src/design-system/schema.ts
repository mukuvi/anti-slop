import { z } from "zod";
import type { AntiSlopConfig, DesignSystem } from "../types.js";

const stringRecord = z.record(z.string(), z.string());
const numberRecord = z.record(z.string(), z.number());

export const DesignSystemSchema = z.object({
  version: z.literal(1),
  project: z.object({
    name: z.string().min(1).max(120),
    framework: z.string().min(1).max(40),
    directionId: z.string().max(80).optional(),
    directionName: z.string().max(120).optional(),
  }),
  colors: stringRecord,
  typography: z.object({
    display: z.string().min(1),
    body: z.string().min(1),
    mono: z.string().min(1),
    scaleRatio: z.number().min(1).max(2),
    sizes: stringRecord,
    weights: numberRecord,
    lineHeights: numberRecord,
  }),
  spacing: z.object({
    base: z.number().positive().max(16),
    scale: z.array(z.number().min(0).max(400)).min(3).max(24),
  }),
  radii: stringRecord,
  shadows: stringRecord,
  components: z.record(
    z.string(),
    z.record(z.string(), z.union([z.string(), z.number()])),
  ),
  motion: z.object({
    durations: stringRecord,
    easing: stringRecord,
    reducedMotion: z.string().min(1),
  }),
  backgrounds: z.object({
    default: z.string().min(1),
    rules: z.array(z.string()),
    allowed: z.array(z.string()).min(1),
  }),
  breakpoints: numberRecord,
  history: z
    .array(z.object({ directionId: z.string(), at: z.string() }))
    .max(50)
    .default([]),
  updatedAt: z.string(),
});

export const AntiSlopConfigSchema = z.object({
  version: z.literal(1),
  project: z.object({
    name: z.string().min(1).max(120),
    framework: z.string().min(1).max(40),
    createdAt: z.string(),
  }),
  agent: z.object({
    strictness: z.enum(["balanced", "strict", "advisory"]),
    preserveExistingDesign: z.boolean(),
    allowFileModification: z.boolean(),
    requireApproval: z.boolean(),
  }),
  design: z.object({
    directionId: z.string().max(80).optional(),
    directionName: z.string().max(120).optional(),
    industry: z.string().max(80).optional(),
    audience: z.string().max(200).optional(),
    personality: z.array(z.string().max(40)).max(12),
    avoid: z.array(z.string().max(200)).max(30),
  }),
  review: z.object({
    ignore: z.array(z.string().max(200)).max(100),
    include: z.array(z.string().max(200)).max(100),
    maxFiles: z.number().int().positive().max(2000),
  }),
  provider: z.object({
    provider: z.string().max(40),
    model: z.string().max(120),
  }),
  designSystem: DesignSystemSchema,
  history: z
    .array(z.object({ directionId: z.string(), at: z.string() }))
    .max(50)
    .default([]),
});

export type ParsedConfig = z.infer<typeof AntiSlopConfigSchema>;
export type ParsedDesignSystem = z.infer<typeof DesignSystemSchema>;

export function assertConfig(value: unknown): AntiSlopConfig {
  return AntiSlopConfigSchema.parse(value) as AntiSlopConfig;
}

export function assertDesignSystem(value: unknown): DesignSystem {
  return DesignSystemSchema.parse(value) as DesignSystem;
}
