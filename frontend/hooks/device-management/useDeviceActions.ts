import { apiClient, succeeds } from "@/lib/api";

const postToDevice = (deviceId: number, action: string, body?: unknown) =>
  succeeds(apiClient.post(`/devices/${deviceId}/${action}`, body));

type BatchAccessResult =
  { success: true; results: { success: boolean }[] } | { success: false };

const grantBatchTemporaryAccess = async (
  deviceIds: number[],
  durationMinutes: number,
  bypassPolicies?: boolean,
): Promise<BatchAccessResult> => {
  try {
    const { results } = await apiClient.post<{
      results: { success: boolean }[];
    }>("/devices/batch/temporary-access", {
      deviceIds,
      durationMinutes,
      bypassPolicies,
    });
    return { success: true, results };
  } catch (error) {
    console.error("Error granting batch temporary access:", error);
    return { success: false };
  }
};

const deviceActions = {
  approveDevice: (deviceId: number) => postToDevice(deviceId, "approve"),
  rejectDevice: (deviceId: number) => postToDevice(deviceId, "reject"),
  setPendingDevice: (deviceId: number) => postToDevice(deviceId, "set-pending"),
  deleteDevice: (deviceId: number) => postToDevice(deviceId, "delete"),
  renameDevice: (deviceId: number, newName: string) =>
    postToDevice(deviceId, "rename", { newName }),
  grantTemporaryAccess: (
    deviceId: number,
    durationMinutes: number,
    bypassPolicies?: boolean,
  ) =>
    postToDevice(deviceId, "temporary-access", {
      durationMinutes,
      bypassPolicies,
    }),
  grantBatchTemporaryAccess,
  revokeTemporaryAccess: (deviceId: number) =>
    postToDevice(deviceId, "revoke-temporary-access"),
};

export const useDeviceActions = () => deviceActions;
