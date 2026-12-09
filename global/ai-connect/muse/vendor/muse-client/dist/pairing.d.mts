import { n as DeviceCredentials } from "./api-92d55161.mjs";
export interface PairMacOSOptions {
  directory?: string;
  /** Omit to read the directory's sdk_token file. Never pass secrets on a command line. */
  sdkToken?: string;
  /** Discovery only: stop before authorization and return undefined. */
  probe?: boolean;
  signal?: AbortSignal;
  onProgress?: (message: string) => void;
}
export declare function validateSDKToken(token: string): string;
/** Build and cache the native macOS Bluetooth transport helper. */
export declare function buildPairingHelper(onProgress?: (message: string) => void): Promise<string>;
/** Pair a software gadget through the official phone app. Existing pairings are preserved. */
export declare function pairMacOS(options?: PairMacOSOptions): Promise<DeviceCredentials | undefined>;