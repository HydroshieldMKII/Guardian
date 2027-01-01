import { apiClient } from "@/lib/api";
import type { PortalDevice, PortalSettings, PortalUserRules } from "@/types";

interface PortalRulesResponse {
  enabled?: boolean;
  rules?: PortalUserRules | null;
}

export const portalApi = {
  devices: () => apiClient.get<PortalDevice[]>("/user-portal/devices"),

  settings: () => apiClient.get<PortalSettings>("/user-portal/settings"),

  rules: async (): Promise<PortalUserRules | null> => {
    const response =
      await apiClient.get<PortalRulesResponse>("/user-portal/rules");
    return response.enabled && response.rules ? response.rules : null;
  },

  sendNote: (deviceId: number, description: string) =>
    apiClient.post<void>(`/user-portal/devices/${deviceId}/request`, {
      description,
    }),
};
