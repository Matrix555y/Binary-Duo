const device = navigator as Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};
export const lightweight =
  navigator.hardwareConcurrency <= 4 ||
  (device.deviceMemory ?? Infinity) <= 4 ||
  !!device.connection?.saveData;
