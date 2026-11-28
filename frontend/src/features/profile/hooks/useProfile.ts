import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  fetchCurrentProfile,
  updateCurrentProfile,
} from "../api/profile.api";
import type { UpdateCurrentProfileInput } from "../types/profile";

export const profileQueryKeys = {
  current: ["profile", "current"] as const,
};

export function useCurrentProfile() {
  return useQuery({
    queryKey: profileQueryKeys.current,
    queryFn: fetchCurrentProfile,
  });
}

export function useUpdateCurrentProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: UpdateCurrentProfileInput) =>
      updateCurrentProfile(values),
    onSuccess: (profile) => {
      queryClient.setQueryData(profileQueryKeys.current, profile);
    },
  });
}
