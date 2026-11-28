import { z } from "zod";

import { USER_ROLES } from "../../../types/auth";

export const currentProfileSchema = z.object({
  email: z.string().email(),
  role: z.enum(USER_ROLES).nullable(),
  first_name: z.string(),
  last_name: z.string(),
  phone_number: z.string(),
  address: z.string(),
  city: z.string(),
  country: z.string(),
  date_of_birth: z.string().nullable(),
  emergency_contact: z.string(),
});

export type CurrentProfile = z.infer<typeof currentProfileSchema>;

export interface UpdateCurrentProfileInput {
  first_name: string;
  last_name: string;
  phone_number: string;
  address: string;
  city: string;
  country: string;
  date_of_birth: string | null;
  emergency_contact: string;
}
