import { mkdir, open, readFile, rename, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { n as object, r as requiredString } from "./api-c4e1e092.mjs";
// src/credentials.ts
function defaultCredentialsDirectory() {
	return process.platform === "darwin" ? join(homedir(), "Library", "Application Support", "MuseGadgetPair") : "/var/lib/musegadget";
}
/** Remove local pairing credentials, keeping the device identity and SDK token.
* Returns false if no pairing exists. Does not revoke the device on Muse.
*/
async function unpair(directory = defaultCredentialsDirectory()) {
	const lockPath = join(directory, "pair.lock");
	let lock;
	try {
		lock = await open(lockPath, "wx", 384);
	} catch (error) {
		const code = error.code;
		if (code === "ENOENT") return false;
		if (code === "EEXIST") throw new Error("Pairing is in progress or the directory is locked. Stop pairing before running unpair.");
		throw error;
	}
	try {
		await lock.writeFile(String(process.pid));
		try {
			await unlink(join(directory, "pairing.json"));
			return true;
		} catch (error) {
			if (error.code === "ENOENT") return false;
			throw error;
		}
	} finally {
		await lock.close();
		await unlink(lockPath);
	}
}
/** Reads the pairing files from the original gadget SDK / macOS experiment. */
async function loadCredentials(directory = defaultCredentialsDirectory()) {
	const [pairing, identity] = await Promise.all([readFile(join(directory, "pairing.json"), "utf8").then((s) => object(JSON.parse(s))), readFile(join(directory, "identity.json"), "utf8").then((s) => object(JSON.parse(s)))]);
	const mac = requiredString(identity.mac, "paired identity MAC");
	if (!/^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/.test(mac)) throw new Error("Invalid paired identity MAC");
	let sdkToken;
	try {
		sdkToken = (await readFile(join(directory, "sdk_token"), "utf8")).trim() || void 0;
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
	}
	return {
		accessToken: requiredString(pairing.access_token, "device access token"),
		refreshToken: requiredString(pairing.refresh_token, "device refresh token"),
		deviceId: `homelink-${mac.replaceAll(":", "").slice(-6)}`,
		sdkToken,
		sdkTokenHint: typeof pairing.sdk_token_hint === "string" && pairing.sdk_token_hint.length === 12 ? pairing.sdk_token_hint : void 0,
		apiUrl: typeof pairing.api_url_v2 === "string" ? pairing.api_url_v2 || void 0 : void 0,
		noiseHost: typeof pairing.noise_host === "string" ? pairing.noise_host || void 0 : void 0,
		savedAt: typeof pairing.access_token_saved_at === "number" ? pairing.access_token_saved_at : void 0
	};
}
/** Atomically updates the original pairing file; never logs tokens. */
async function saveCredentials(credentials, directory = defaultCredentialsDirectory()) {
	await mkdir(directory, {
		recursive: true,
		mode: 448
	});
	const path = join(directory, "pairing.json");
	let previous = {};
	try {
		previous = object(JSON.parse(await readFile(path, "utf8")));
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
	}
	const data = {
		...previous,
		access_token: credentials.accessToken,
		refresh_token: credentials.refreshToken,
		...credentials.sdkTokenHint !== void 0 ? { sdk_token_hint: credentials.sdkTokenHint } : {},
		token_type: "device",
		api_url_v2: credentials.apiUrl ?? "",
		noise_host: credentials.noiseHost ?? "",
		access_token_saved_at: credentials.savedAt ?? Math.floor(Date.now() / 1e3)
	};
	const temporary = `${path}.${randomUUID()}.tmp`;
	try {
		const file = await open(temporary, "wx", 384);
		try {
			await file.writeFile(JSON.stringify(data, null, 2));
			await file.sync();
		} finally {
			await file.close();
		}
		await rename(temporary, path);
	} finally {
		await unlink(temporary).catch(() => {});
	}
}
export { defaultCredentialsDirectory, loadCredentials, saveCredentials, unpair };

//# sourceMappingURL=credentials.mjs.map