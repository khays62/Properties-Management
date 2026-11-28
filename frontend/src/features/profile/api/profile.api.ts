import { api } from "../../../services/api";
import {
  currentProfileSchema,
  type CurrentProfile,
  type UpdateCurrentProfileInput,
} from "../types/profile";

export async function fetchCurrentProfile(): Promise<CurrentProfile> {
  const response = await api.get<unknown>("auth/profile/");
  return currentProfileSchema.parse(response.data);
}

export async function updateCurrentProfile(
  values: UpdateCurrentProfileInput,
): Promise<CurrentProfile> {
  const response = await api.patch<unknown>("auth/profile/", values);
  return currentProfileSchema.parse(response.data);
}
