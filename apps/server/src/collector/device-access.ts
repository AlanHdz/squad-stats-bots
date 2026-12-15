export type DeviceAccess = 'ok' | 'revoked' | 'unverified' | 'other-player';

interface DeviceLike {
  playerId: string;
  verifiedAt: Date | null;
  revokedAt: Date | null;
}

export function deviceAccess(device: DeviceLike | null, playerId: string) : DeviceAccess {
  if (device?.revokedAt) return 'revoked';
  if (!device?.verifiedAt) return 'unverified';
  if (device.playerId !== playerId) return 'other-player';
  return 'ok';
}