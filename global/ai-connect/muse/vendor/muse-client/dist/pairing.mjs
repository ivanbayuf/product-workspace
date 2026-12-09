import { execFile, spawn } from "node:child_process";
import { createCipheriv, createDecipheriv, createECDH, createHash, createHmac, hkdfSync, randomBytes, randomUUID } from "node:crypto";
import { access, copyFile, mkdir, mkdtemp, readFile, rename, rm } from "node:fs/promises";
import { closeSync, existsSync, fsyncSync, openSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { connect } from "node:net";
import { i as MuseError, n as object, o as MuseProtocolError, r as requiredString, t as MuseAccount } from "./api-c4e1e092.mjs";
import { defaultCredentialsDirectory } from "./credentials.mjs";
// src/pairing/protocol.ts
const LABEL = "hatch-link ble setup v1";
const hash = (...data) => createHash("sha256").update(Buffer.concat(data)).digest();
const expand = (key, info) => createHmac("sha256", key).update(info).update(Buffer.from([1])).digest();
const encode = (value) => Buffer.from(value).toString("base64url");
function decode(value, max = 4096) {
	if (typeof value !== "string" || !value.length || value.length > max || value.length % 4 === 1 || !/^[\w-]+$/.test(value)) throw new MuseProtocolError("Invalid pairing encoding");
	return Buffer.from(value, "base64url");
}
function iv(direction, counter) {
	const nonce = Buffer.alloc(12);
	nonce[0] = direction;
	nonce.writeBigUInt64BE(counter, 4);
	return nonce;
}
function identityFromMac(mac) {
	if (!/^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/.test(mac)) throw new MuseProtocolError("Invalid device identity");
	const suffix = mac.replaceAll(":", "").slice(-6);
	return {
		mac,
		nodeId: `homelink-${suffix}`,
		deviceId: `hatch-link:${mac}`,
		name: `MuseGadget${suffix.toUpperCase()}`
	};
}
function newIdentity() {
	const raw = randomBytes(6);
	raw[0] = raw[0] & 252 | 2;
	return identityFromMac([...raw].map((n) => n.toString(16).padStart(2, "0")).join(":"));
}
var PairingSession = class {
	identity;
	version;
	testOptions;
	rx;
	tx;
	sessionId = "";
	received = 0n;
	sent = 0n;
	deadline = 0;
	phase = "idle";
	constructor(identity, version = "0.1.0", testOptions = {}) {
		this.identity = identity;
		this.version = version;
		this.testOptions = testOptions;
	}
	now() {
		return this.testOptions.now?.() ?? performance.now();
	}
	reset() {
		this.rx?.fill(0);
		this.tx?.fill(0);
		this.rx = this.tx = void 0;
		this.phase = "idle";
		this.deadline = 0;
		this.sessionId = "";
	}
	assertLive() {
		if (this.phase === "idle" || this.now() > this.deadline) {
			this.reset();
			throw new MuseProtocolError("Pairing session expired");
		}
	}
	info() {
		return {
			device_id: this.identity.deviceId,
			mac: this.identity.mac,
			model: "hatch_link",
			pairing_protocol: 5,
			pairing_auth: "none",
			pairing_auth_epoch: 0,
			pairing_policy: "confirm_app"
		};
	}
	hello(command) {
		this.reset();
		if (command.version !== 5 || command.pairing_auth !== "none" || command.pairing_policy !== "confirm_app") throw new MuseProtocolError("Unsupported pairing hello");
		const mobilePub = decode(command.mobile_pub), mobileNonce = decode(command.mobile_nonce);
		if (mobilePub.length !== 65 || mobilePub[0] !== 4 || mobileNonce.length !== 16) throw new MuseProtocolError("Invalid pairing key material");
		const ecdh = createECDH("prime256v1");
		if (this.testOptions.privateKey) ecdh.setPrivateKey(this.testOptions.privateKey);
		else ecdh.generateKeys();
		const devicePub = ecdh.getPublicKey();
		const deviceNonce = this.testOptions.nonce ?? randomBytes(16);
		const transcript = [
			"hatch-link-pairing-v5",
			"version=5",
			"initiator_role=mobile",
			"responder_role=link",
			`device_id=${this.identity.deviceId}`,
			`node_id=${this.identity.nodeId}`,
			`mac=${this.identity.mac}`,
			"model=hatch_link",
			`firmware_version=${this.version}`,
			"selected_cipher_suite=p256-hkdf-sha256-aes-gcm-v1",
			"pairing_auth=none",
			"pairing_auth_epoch=0",
			"pairing_policy=confirm_app",
			"confirm_timeout_seconds=0",
			`mobile_pub=${encode(mobilePub)}`,
			`device_pub=${encode(devicePub)}`,
			`mobile_nonce=${encode(mobileNonce)}`,
			`device_nonce=${encode(deviceNonce)}`
		].join("\n");
		const transcriptHash = hash(Buffer.from(transcript));
		const shared = ecdh.computeSecret(mobilePub);
		const secret = Buffer.from(hkdfSync("sha256", shared, hash(mobileNonce, deviceNonce, transcriptHash), LABEL, 32));
		this.rx = expand(secret, "mobile->device");
		this.tx = expand(secret, "device->mobile");
		this.sessionId = encode(hash(Buffer.from("hatch-link session id v1"), transcriptHash, shared).subarray(0, 16));
		secret.fill(0);
		shared.fill(0);
		this.received = this.sent = 0n;
		this.phase = "waiting";
		this.deadline = this.now() + 6e4;
		return {
			type: "pairing_ready",
			version: 5,
			...this.info(),
			node_id: this.identity.nodeId,
			firmware_version: this.version,
			device_pub: encode(devicePub),
			device_nonce: encode(deviceNonce),
			transcript_hash: encode(transcriptHash),
			session_id: this.sessionId
		};
	}
	decrypt(envelope) {
		try {
			this.assertLive();
			const counter = requiredString(envelope.counter, "pairing counter");
			if (!/^\d+$/.test(counter) || counter.length > 20 || BigInt(counter) !== this.received || this.received >= 1n << 64n || envelope.session_id !== this.sessionId) throw new MuseProtocolError("Invalid pairing counter/session");
			const ciphertext = decode(envelope.ciphertext, 16384), tag = decode(envelope.tag);
			if (tag.length !== 16) throw new MuseProtocolError("Invalid pairing authentication tag");
			const cipher = createDecipheriv("aes-256-gcm", this.rx, iv(0, this.received));
			cipher.setAAD(Buffer.from(`${LABEL}|${this.sessionId}|m2d|${this.received}`));
			cipher.setAuthTag(tag);
			const plaintext = Buffer.concat([cipher.update(ciphertext), cipher.final()]);
			this.received++;
			return object(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(plaintext)));
		} catch {
			this.reset();
			throw new MuseProtocolError("Pairing decryption failed");
		}
	}
	confirm(command) {
		this.assertLive();
		if (this.phase !== "waiting" || this.received !== 1n || command.action !== "pairing_client_finished" || Object.keys(command).length !== 1) {
			this.reset();
			throw new MuseProtocolError("Invalid pairing confirmation");
		}
		this.phase = "ready";
		this.deadline = this.now() + 12e4;
	}
	assertConfirmed() {
		this.assertLive();
		if (this.phase !== "ready" && this.phase !== "provisioning") throw new MuseProtocolError("Pairing confirmation required");
	}
	provision() {
		this.assertConfirmed();
		this.phase = "provisioning";
		this.deadline = this.now() + 12e4;
	}
	encrypt(value) {
		this.assertLive();
		if (this.sent >= 1n << 64n) {
			this.reset();
			throw new MuseProtocolError("Pairing counter exhausted");
		}
		const counter = this.sent++;
		const cipher = createCipheriv("aes-256-gcm", this.tx, iv(1, counter));
		cipher.setAAD(Buffer.from(`${LABEL}|${this.sessionId}|d2m|${counter}`));
		const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
		return {
			type: "pairing_encrypted",
			session_id: this.sessionId,
			counter: String(counter),
			ciphertext: encode(ciphertext),
			tag: encode(cipher.getAuthTag())
		};
	}
};
function encodePackets(data) {
	const total = Math.max(1, Math.ceil(data.length / 17));
	if (total > 255) throw new MuseProtocolError("Pairing notification too large");
	return Array.from({ length: total }, (_, i) => Buffer.concat([Buffer.from([
		254,
		i,
		total
	]), data.subarray(i * 17, (i + 1) * 17)]));
}
var PacketAssembler = class {
	parts = [];
	total = 0;
	size = 0;
	reset() {
		this.parts = [];
		this.total = this.size = 0;
	}
	feed(packet) {
		if (packet.length > 8192) {
			this.reset();
			throw new MuseProtocolError("Pairing packet too large");
		}
		if (packet.length < 3 || packet[0] !== 254) return packet;
		const index = packet[1], total = packet[2];
		if (!total) {
			this.reset();
			return;
		}
		if (index === 0 || total !== this.total) {
			this.reset();
			this.total = total;
		}
		if (index !== this.parts.length || index >= total) {
			this.reset();
			return;
		}
		this.size += packet.length - 3;
		if (this.size > 8192) {
			this.reset();
			throw new MuseProtocolError("Pairing message too large");
		}
		this.parts.push(packet.subarray(3));
		if (this.parts.length !== total) return;
		const result = Buffer.concat(this.parts);
		this.reset();
		return result;
	}
};
// src/pairing/controller.ts
var PairingController = class {
	options;
	assembler = new PacketAssembler();
	generation = 0;
	stopped = false;
	encryptedOnly = false;
	provisioning = false;
	constructor(options) {
		this.options = options;
	}
	disconnect() {
		this.generation++;
		this.stopped = true;
		this.options.session.reset();
		this.assembler.reset();
	}
	send(value) {
		this.options.send(encodePackets(Buffer.from(JSON.stringify(value))));
	}
	status(status) {
		this.send(this.options.session.encrypt({
			type: "status",
			status,
			...status === "pairing_confirmed" && this.options.sdkToken ? { sdk_token: this.options.sdkToken } : {}
		}));
	}
	async receive(packet) {
		if (this.stopped) return;
		try {
			const raw = this.assembler.feed(packet);
			if (!raw) return;
			let command = object(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw)));
			const session = this.options.session;
			let encrypted = false;
			if (command.action === "pairing_encrypted") {
				command = session.decrypt(command);
				encrypted = true;
			}
			const action = command.action;
			if (action === "get_device_info") {
				this.options.progress("Phone requested device information.");
				this.send({
					type: "device_info",
					...session.info(),
					node_id: session.identity.nodeId,
					version: session.version,
					build_sha: "",
					network_ready: this.options.online
				});
				return;
			}
			if (this.options.probe) {
				this.options.progress("Discovery probe reached authorization; stopping without accepting credentials.");
				this.options.complete();
				this.disconnect();
				return;
			}
			if (!encrypted && action === "pairing_client_hello") {
				this.generation++;
				this.provisioning = false;
				this.send(session.hello(command));
				this.encryptedOnly = true;
				this.options.progress("Encrypted pairing handshake started.");
				return;
			}
			if (!encrypted) {
				if (!this.encryptedOnly) this.options.send([Buffer.from("error_encryption_required")]);
				return;
			}
			if (action === "pairing_client_finished") {
				session.confirm(command);
				this.status("pairing_confirmed");
				this.options.progress("App consent received; waiting for device credentials.");
				return;
			}
			session.assertConfirmed();
			if (action === "wifi_scan") {
				this.send(session.encrypt({
					type: "wifi_scan_result",
					networks: this.options.online ? [{
						ssid: "Use current connection",
						rssi: -40,
						secure: false
					}] : []
				}));
				return;
			}
			if (action !== "provision_v2") {
				this.status("error_unknown_action");
				return;
			}
			if (this.provisioning) {
				this.status("error_operation_in_progress");
				return;
			}
			if (command.token_type !== "device" || typeof command.ssid !== "string" || typeof command.password !== "string" || typeof command.access_token !== "string" || !command.access_token || typeof command.refresh_token !== "string" || !command.refresh_token) {
				this.status("error_missing_credentials");
				return;
			}
			session.provision();
			this.provisioning = true;
			const generation = this.generation;
			const credentials = {
				accessToken: requiredString(command.access_token, "device access token"),
				refreshToken: requiredString(command.refresh_token, "device refresh token"),
				deviceId: session.identity.nodeId,
				sdkToken: this.options.sdkToken,
				sdkTokenHint: this.options.sdkToken?.trim().slice(0, 12),
				apiUrl: typeof command.api_url_v2 === "string" ? command.api_url_v2 || void 0 : void 0,
				noiseHost: typeof command.noise_host === "string" ? command.noise_host || void 0 : void 0,
				savedAt: Math.floor(Date.now() / 1e3)
			};
			this.status("wifi_connecting");
			if (!this.options.online) {
				this.status("wifi_failed");
				this.provisioning = false;
				return;
			}
			this.status("wifi_connected");
			try {
				await this.options.verify(credentials);
			} catch {
				if (this.stopped || generation !== this.generation) return;
				this.status("auth_failed");
				throw new MuseProtocolError("Muse rejected the provisioned credentials or could not be reached");
			}
			if (this.stopped || generation !== this.generation) return;
			session.assertConfirmed();
			try {
				this.options.save(credentials);
			} catch {
				this.status("error_storage");
				throw new MuseProtocolError("Could not save pairing credentials");
			}
			this.options.progress("Device credentials verified and saved.");
			this.status("auth_ok");
			this.options.complete(credentials);
			this.disconnect();
		} catch (error) {
			if (this.stopped) return;
			this.disconnect();
			this.options.failed(error instanceof MuseProtocolError ? error : new MuseProtocolError("Invalid pairing message"));
		}
	}
};
// src/pairing.ts
const exec = promisify(execFile);
const nativeDirectory = fileURLToPath(new URL("../native/macos/", import.meta.url));
function validateSDKToken(token) {
	const value = token.trim();
	if (!/^mgst_[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(value)) throw new MuseError("Invalid SDK token format");
	return value;
}
/** Build and cache the native macOS Bluetooth transport helper. */
async function buildPairingHelper(onProgress = () => {}) {
	if (process.platform !== "darwin") throw new MuseError("Bluetooth pairing currently supports macOS only");
	const [source, plist] = await Promise.all([readFile(join(nativeDirectory, "PairingHelper.swift")), readFile(join(nativeDirectory, "Info.plist"))]);
	const digest = createHash("sha256").update(source).update(plist).update(process.arch).digest("hex").slice(0, 20);
	const cache = join(homedir(), "Library", "Caches", "muse-client", "bluetooth");
	const destination = join(cache, digest);
	const executable = join(destination, "Muse Pair.app", "Contents", "MacOS", "MusePair");
	try {
		await access(executable);
		return executable;
	} catch {}
	onProgress("Compiling the macOS Bluetooth helper (requires Xcode Command Line Tools)…");
	await mkdir(cache, {
		recursive: true,
		mode: 448
	});
	const temporary = await mkdtemp(join(cache, "build-"));
	const app = join(temporary, "Muse Pair.app");
	try {
		await mkdir(join(app, "Contents", "MacOS"), { recursive: true });
		await exec("xcrun", [
			"swiftc",
			"-swift-version",
			"5",
			join(nativeDirectory, "PairingHelper.swift"),
			"-o",
			join(app, "Contents", "MacOS", "MusePair"),
			"-framework",
			"AppKit",
			"-framework",
			"CoreBluetooth"
		], { timeout: 6e4 });
		await copyFile(join(nativeDirectory, "Info.plist"), join(app, "Contents", "Info.plist"));
		await exec("codesign", [
			"--force",
			"--sign",
			"-",
			app
		], { timeout: 15e3 });
		try {
			await rename(temporary, destination);
		} catch (error) {
			if (!existsSync(executable)) throw error;
		}
		return executable;
	} catch {
		throw new MuseError("Could not compile the Bluetooth helper. Install Xcode Command Line Tools with xcode-select --install.");
	} finally {
		await rm(temporary, {
			recursive: true,
			force: true
		});
	}
}
function writePrivate(path, data) {
	const temporary = `${path}.${randomUUID()}.tmp`;
	try {
		const fd = openSync(temporary, "wx", 384);
		try {
			writeFileSync(fd, data);
			fsyncSync(fd);
		} finally {
			closeSync(fd);
		}
		renameSync(temporary, path);
	} finally {
		if (existsSync(temporary)) unlinkSync(temporary);
	}
}
async function online() {
	return new Promise((resolve) => {
		const socket = connect({
			host: "api.muse.ai",
			port: 443
		});
		const finish = (ok) => {
			socket.destroy();
			resolve(ok);
		};
		socket.setTimeout(5e3, () => finish(false));
		socket.once("connect", () => finish(true));
		socket.once("error", () => finish(false));
	});
}
/** Pair a software gadget through the official phone app. Existing pairings are preserved. */
async function pairMacOS(options = {}) {
	if (process.platform !== "darwin") throw new MuseError("Bluetooth pairing currently supports macOS only");
	options.signal?.throwIfAborted();
	const directory = resolve(options.directory ?? defaultCredentialsDirectory());
	await mkdir(directory, {
		recursive: true,
		mode: 448
	});
	if (!options.probe && existsSync(join(directory, "pairing.json"))) throw new MuseError("Already paired. Run cli chat, or choose a different --credentials directory for a new gadget.");
	let sdkToken;
	if (!options.probe) sdkToken = validateSDKToken(options.sdkToken ?? await readFile(join(directory, "sdk_token"), "utf8"));
	const lockPath = join(directory, "pair.lock");
	let lock;
	try {
		lock = openSync(lockPath, "wx", 384);
	} catch {
		throw new MuseError(`Pairing directory is locked. Stop any pairing process first; if none is running, remove ${lockPath}.`);
	}
	try {
		writeFileSync(lock, String(process.pid));
		let identity;
		try {
			identity = identityFromMac(requiredString(object(JSON.parse(await readFile(join(directory, "identity.json"), "utf8"))).mac, "identity MAC"));
		} catch (error) {
			if (error.code !== "ENOENT") throw error;
			identity = newIdentity();
			writePrivate(join(directory, "identity.json"), JSON.stringify({ mac: identity.mac }, null, 2));
		}
		if (sdkToken) writePrivate(join(directory, "sdk_token"), sdkToken + "\n");
		const progress = options.onProgress ?? (() => {});
		const executable = await buildPairingHelper(progress);
		options.signal?.throwIfAborted();
		const networkReady = await online();
		if (!networkReady && !options.probe) throw new MuseError("Cannot reach Muse. Connect this Mac to the internet and retry.");
		options.signal?.throwIfAborted();
		progress(`Device: ${identity.name}. Open Muse > Settings > Devices > Add Device (Developer mode enabled).`);
		return await new Promise((resolveResult, reject) => {
			const child = spawn(executable, [], { stdio: [
				"pipe",
				"pipe",
				"pipe"
			] });
			let finished = false, completed = false;
			let credentials;
			let buffer = "";
			const send = (event) => {
				if (!finished && !child.stdin.destroyed) child.stdin.write(JSON.stringify(event) + "\n");
			};
			const finish = (error) => {
				if (finished) return;
				finished = true;
				controller.disconnect();
				clearTimeout(timer);
				options.signal?.removeEventListener("abort", aborted);
				child.stdin.end();
				child.kill();
				if (error) reject(error);
				else resolveResult(credentials);
			};
			const aborted = () => finish(new MuseError("Pairing cancelled"));
			const timer = setTimeout(() => finish(new MuseError("Pairing timed out after ten minutes")), 6e5);
			const controller = new PairingController({
				session: new PairingSession(identity),
				sdkToken,
				probe: options.probe,
				online: networkReady,
				send: (packets) => send({
					event: "packets",
					packets: packets.map((p) => p.toString("base64"))
				}),
				progress,
				verify: async (value) => {
					if (!(await new MuseAccount({ credentials: {
						...value,
						refreshToken: ""
					} }).listVMs()).length) throw new MuseError("No Muse VM available");
				},
				save: (value) => {
					if (existsSync(join(directory, "pairing.json"))) throw new MuseError("Pairing already exists");
					writePrivate(join(directory, "pairing.json"), JSON.stringify({
						access_token: value.accessToken,
						refresh_token: value.refreshToken,
						token_type: "device",
						api_url_v2: value.apiUrl ?? "",
						noise_host: value.noiseHost ?? "",
						access_token_saved_at: value.savedAt,
						sdk_token_hint: value.sdkTokenHint
					}, null, 2));
				},
				complete: (value) => {
					completed = true;
					credentials = value;
					send({ event: "complete" });
				},
				failed: (error) => finish(error)
			});
			options.signal?.addEventListener("abort", aborted, { once: true });
			if (options.signal?.aborted) {
				aborted();
				return;
			}
			child.stdin.on("error", () => finish(new MuseError("Bluetooth helper input closed")));
			child.stderr.setEncoding("utf8");
			child.stderr.on("data", (chunk) => {
				for (const line of chunk.split("\n")) if (line.startsWith("[MusePair BLE] ")) progress(line);
			});
			child.on("error", () => finish(new MuseError("Could not start Bluetooth helper")));
			child.on("close", () => finish(completed ? void 0 : new MuseError("Bluetooth helper closed before pairing completed")));
			child.stdout.setEncoding("utf8");
			child.stdout.on("data", (data) => {
				if (finished) return;
				buffer += data;
				if (buffer.length > 262144) {
					finish(new MuseError("Bluetooth helper output exceeded size limit"));
					return;
				}
				let offset;
				while ((offset = buffer.indexOf("\n")) >= 0) {
					const line = buffer.slice(0, offset);
					buffer = buffer.slice(offset + 1);
					try {
						const event = object(JSON.parse(line));
						switch (event.event) {
							case "ready":
								send({
									event: "start",
									name: identity.name
								});
								break;
							case "advertising":
								progress(`Advertising ${identity.name}; waiting for the phone.`);
								break;
							case "subscribed":
								progress("Phone connected.");
								break;
							case "bluetooth":
								if (event.state === 4) progress("Bluetooth is off. Turn it on in System Settings.");
								break;
							case "write":
								controller.receive(Buffer.from(requiredString(event.data, "BLE packet"), "base64"));
								break;
							case "disconnected":
								if (!completed) finish(new MuseError("Phone disconnected. Run cli pair to retry."));
								break;
							case "error": finish(new MuseError(requiredString(event.message, "helper error")));
						}
					} catch {
						finish(new MuseError("Invalid Bluetooth helper message"));
					}
				}
			});
		});
	} finally {
		closeSync(lock);
		unlinkSync(lockPath);
	}
}
export { buildPairingHelper, pairMacOS, validateSDKToken };

//# sourceMappingURL=pairing.mjs.map