import { apiClient, succeeds } from "@/lib/api";
import type { UserPreference } from "@/types";

const userPath = (userId: string) => `/users/${encodeURIComponent(userId)}`;

const userPreferences = {
  updateUserPreference: (userId: string, defaultBlock: boolean | null) =>
    succeeds(
      apiClient.post(`${userPath(userId)}/preference`, { defaultBlock }),
    ),
  updateUserIPPolicy: (
    userId: string,
    updates: Partial<
      Pick<UserPreference, "networkPolicy" | "ipAccessPolicy" | "allowedIPs">
    >,
  ) => succeeds(apiClient.post(`${userPath(userId)}/ip-policy`, updates)),
};

export const useUserPreferences = () => userPreferences;
