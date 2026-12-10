import { z } from "zod";

const PLATFORMS = ["Rapido", "Swiggy", "Zomato", "Uber", "Other"];

export const registerSchema = z.object({
  fullName: z.string().trim().min(2),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8),
  phone: z.string().trim().optional(),
  city: z.string().trim().min(2),
  occupation: z.string().trim().min(2),
  primaryPlatform: z.enum(PLATFORMS),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).optional(),
  phone: z.string().trim().optional(),
  city: z.string().trim().min(2).optional(),
  occupation: z.string().trim().min(2).optional(),
  primaryPlatform: z.enum(PLATFORMS).optional(),
  platforms: z.array(z.string().trim().min(1)).optional(),
});
