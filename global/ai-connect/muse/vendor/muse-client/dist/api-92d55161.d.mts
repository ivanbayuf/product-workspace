interface DeviceCredentials {
  accessToken: string;
  refreshToken: string;
  /** The node_id used during pairing, e.g. homelink-123abc. */
  deviceId: string;
  sdkToken?: string;
  /** First 12 characters of the SDK token used when this device paired. */
  sdkTokenHint?: string;
  apiUrl?: string;
  noiseHost?: string;
  savedAt?: number;
}
interface MuseVM {
  id: string;
  name: string;
  url: string;
  authToken: string;
  isDefault: boolean;
}
interface AccountOptions {
  credentials: DeviceCredentials;
  /** Must durably save rotated tokens before resolving. */
  onCredentials?: (credentials: DeviceCredentials) => Promise<void> | void;
  /** Non-fatal configuration warnings; never contains a full token. */
  onWarning?: (message: string) => void;
  fetch?: typeof globalThis.fetch;
}
declare class MuseAccount {
  private readonly options;
  private current;
  private refreshing?;
  constructor(options: AccountOptions);
  get credentials(): DeviceCredentials;
  private call;
  refresh(): Promise<DeviceCredentials>;
  private rotate;
  listVMs(): Promise<MuseVM[]>;
}
export { MuseVM as i, DeviceCredentials as n, MuseAccount as r, AccountOptions as t };