import { z } from "zod";

export const registerSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  phone: z.string().optional(),
  city: z.string().min(2),
  occupation: z.string().min(2),
  primaryPlatform: z.enum(["Rapido", "Swiggy", "Zomato", "Uber", "Other"]),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
