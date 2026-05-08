import { z } from "zod";
import { isStrongPassword } from "../../utils/password";

const phoneSchema = z
  .string()
  .min(7)
  .regex(/^[+\d\s()-]+$/, {
    message: "Phone number can contain only digits, spaces, +, -, and parentheses",
  });

const strongPasswordSchema = z.string().min(8).refine(isStrongPassword, {
  message: "Password must include upper, lower case letters and a number",
});

export const registerSchema = z
  .object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    phone: phoneSchema,
    login: z
      .string()
      .min(3)
      .max(32)
      .regex(/^[a-zA-Z0-9._-]+$/, {
        message: "Login can use only letters, numbers, dot, underscore, and dash",
      }),
    password: strongPasswordSchema,
    passwordConfirmation: z.string().min(1),
  })
  .superRefine((value, ctx) => {
    if (value.password !== value.passwordConfirmation) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["passwordConfirmation"],
        message: "Password confirmation does not match",
      });
    }
  });

export const loginSchema = z.object({
  login: z.string().min(1),
  password: z.string().min(1),
});

export const createSellerSchema = z.object({
  login: z
    .string()
    .min(3)
    .max(32)
    .regex(/^[a-zA-Z0-9._-]+$/, {
      message: "Login can use only letters, numbers, dot, underscore, and dash",
    }),
  password: strongPasswordSchema,
});

export const updateSellerPasswordSchema = z.object({
  password: strongPasswordSchema,
});

export const changePasswordSchema = z
  .object({
    oldPassword: z.string().min(1).optional(),
    newPassword: strongPasswordSchema,
  })
  .superRefine((value, ctx) => {
    if (value.oldPassword && value.oldPassword === value.newPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["newPassword"],
        message: "New password must be different from old password",
      });
    }
  });
