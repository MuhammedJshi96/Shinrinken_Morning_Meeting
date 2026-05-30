import { z } from "zod";
import {
  DAILY_DUTY_STATUSES,
  EQUIPMENT_STATUSES,
} from "@/lib/status-options";
import { PERSON_ROLE_TYPES } from "@/lib/person-rules";

export const personSchema = z.object({
  name: z.string().trim().min(2).max(100),
  roleType: z.enum(PERSON_ROLE_TYPES),
  email: z.string().trim().email().optional().or(z.literal("")),
});

export const semesterSchema = z
  .object({
    name: z.string().trim().min(3).max(100),
    startDate: z.string().date(),
    endDate: z.string().date(),
    copyAssignments: z.boolean(),
  })
  .refine((input) => input.startDate <= input.endDate, {
    message: "The end date must be after the start date.",
  });

export const roleSchema = z.object({
  name: z.string().trim().min(2).max(180),
});

export const dailyStatusSchema = z.enum([
  DAILY_DUTY_STATUSES.PENDING,
  DAILY_DUTY_STATUSES.COMPLETED,
  DAILY_DUTY_STATUSES.NOT_COMPLETED,
  DAILY_DUTY_STATUSES.SKIPPED,
  DAILY_DUTY_STATUSES.PROBLEM,
]);

export const equipmentStatusSchema = z.enum([
  EQUIPMENT_STATUSES.NOT_CHECKED,
  EQUIPMENT_STATUSES.COMPLETED,
  EQUIPMENT_STATUSES.PROBLEM,
  EQUIPMENT_STATUSES.NOT_APPLICABLE,
]);
