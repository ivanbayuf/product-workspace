import { n as DeviceCredentials } from "./api-92d55161.mjs";
export declare function defaultCredentialsDirectory(): string;
/** Remove local pairing credentials, keeping the device identity and SDK token.
 * Returns false if no pairing exists. Does not revoke the device on Muse.
 */
export declare function unpair(directory?: string): Promise<boolean>;
/** Reads the pairing files from the original gadget SDK / macOS experiment. */
export declare function loadCredentials(directory?: string): Promise<DeviceCredentials>;
/** Atomically updates the original pairing file; never logs tokens. */
export declare function saveCredentials(credentials: DeviceCredentials, directory?: string): Promise<void>;