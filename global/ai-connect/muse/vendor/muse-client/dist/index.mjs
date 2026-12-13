import { a as MuseHttpError, i as MuseError, n as object, o as MuseProtocolError, r as requiredString, t as MuseAccount } from "./api-c4e1e092.mjs";
import { createCipheriv, createDecipheriv, createHash, createHmac, createPrivateKey, createPublicKey, diffieHellman, generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import WebSocket from "ws";
// src/noise/crypto.ts
const EMPTY = Buffer.alloc(0);
const publicPrefix = Buffer.from("302a300506032b656e032100", "hex");
const privatePrefix = Buffer.from("302e020100300506032b656e04220420", "hex");
const hash = (...data) => createHash("sha256").update(Buffer.concat(data)).digest();
const hmac = (key, data) => createHmac("sha256", key).update(data).digest();
function hkdf(key, input) {
	const temp = hmac(key, input);
	const first = hmac(temp, Buffer.from([1]));
	return [first, hmac(temp, Buffer.concat([first, Buffer.from([2])]))];
}
var CipherState = class {
	key;
	nonce = 0n;
	dead = false;
	constructor(key) {
		this.key = key;
	}
	iv() {
		if (this.dead || this.nonce >= 9007199254740991n) throw new MuseProtocolError("Noise cipher unavailable");
		const iv = Buffer.alloc(12);
		iv.writeBigUInt64BE(this.nonce++, 4);
		return iv;
	}
	encrypt(data, ad = EMPTY) {
		if (this.dead) throw new MuseProtocolError("Noise cipher unavailable");
		if (!this.key) return Buffer.from(data);
		try {
			const cipher = createCipheriv("aes-256-gcm", this.key, this.iv());
			cipher.setAAD(ad);
			return Buffer.concat([
				cipher.update(data),
				cipher.final(),
				cipher.getAuthTag()
			]);
		} catch (error) {
			this.dead = true;
			throw error;
		}
	}
	decrypt(data, ad = EMPTY) {
		if (this.dead) throw new MuseProtocolError("Noise cipher unavailable");
		if (!this.key) return Buffer.from(data);
		try {
			if (data.length < 16) throw new Error("Missing authentication tag");
			const cipher = createDecipheriv("aes-256-gcm", this.key, this.iv());
			cipher.setAAD(ad);
			cipher.setAuthTag(data.subarray(-16));
			return Buffer.concat([cipher.update(data.subarray(0, -16)), cipher.final()]);
		} catch {
			this.dead = true;
			throw new MuseProtocolError("Noise authentication failed");
		}
	}
};
function keyPair(raw) {
	const privateKey = raw ? createPrivateKey({
		key: Buffer.concat([privatePrefix, raw]),
		type: "pkcs8",
		format: "der"
	}) : generateKeyPairSync("x25519").privateKey;
	return {
		privateKey,
		publicKey: createPublicKey(privateKey).export({
			type: "spki",
			format: "der"
		}).subarray(-32)
	};
}
function dh(privateKey, raw) {
	if (raw.length !== 32) throw new MuseProtocolError("Invalid X25519 key");
	const publicKey = createPublicKey({
		key: Buffer.concat([publicPrefix, raw]),
		type: "spki",
		format: "der"
	});
	return diffieHellman({
		privateKey,
		publicKey
	});
}
var NoiseInitiator = class {
	fixedKeys;
	h = Buffer.alloc(32);
	ck;
	cipher = new CipherState();
	ephemeral;
	remoteEphemeral;
	phase = "new";
	constructor(fixedKeys) {
		this.fixedKeys = fixedKeys;
		this.h.write("Noise_XX_25519_AESGCM_SHA256");
		this.ck = this.h;
		this.mixHash(EMPTY);
	}
	mixHash(data) {
		this.h = hash(this.h, data);
	}
	mixKey(data) {
		const [ck, key] = hkdf(this.ck, data);
		this.ck = ck;
		this.cipher = new CipherState(key);
	}
	encrypt(data) {
		const encrypted = this.cipher.encrypt(data, this.h);
		this.mixHash(encrypted);
		return encrypted;
	}
	decrypt(data) {
		const plain = this.cipher.decrypt(data, this.h);
		this.mixHash(data);
		return plain;
	}
	message1() {
		if (this.phase !== "new") throw new MuseProtocolError("Invalid handshake state");
		this.ephemeral = keyPair(this.fixedKeys?.ephemeral);
		this.mixHash(this.ephemeral.publicKey);
		this.encrypt(EMPTY);
		this.phase = "message1";
		return this.ephemeral.publicKey;
	}
	receiveMessage2(message) {
		if (this.phase !== "message1") throw new MuseProtocolError("Invalid handshake state");
		this.phase = "dead";
		if (message.length < 96) throw new MuseProtocolError("Noise message 2 too short");
		this.remoteEphemeral = message.subarray(0, 32);
		this.mixHash(this.remoteEphemeral);
		this.mixKey(dh(this.ephemeral.privateKey, this.remoteEphemeral));
		const remoteStatic = this.decrypt(message.subarray(32, 80));
		this.mixKey(dh(this.ephemeral.privateKey, remoteStatic));
		this.decrypt(message.subarray(80));
		this.phase = "message2";
	}
	finish() {
		if (this.phase !== "message2") throw new MuseProtocolError("Invalid handshake state");
		this.phase = "dead";
		const local = keyPair(this.fixedKeys?.static);
		const encryptedStatic = this.encrypt(local.publicKey);
		this.mixKey(dh(local.privateKey, this.remoteEphemeral));
		const message = Buffer.concat([encryptedStatic, this.encrypt(EMPTY)]);
		const [send, receive] = hkdf(this.ck, EMPTY);
		this.ck = this.h = Buffer.alloc(32);
		this.ephemeral = void 0;
		this.remoteEphemeral = void 0;
		this.phase = "done";
		return {
			message,
			send: new CipherState(send),
			receive: new CipherState(receive)
		};
	}
};
// src/noise/wire.ts
function varint(value) {
	let n = BigInt(value);
	if (n < 0n || n > 18446744073709551615n) throw new MuseProtocolError("Invalid protobuf integer");
	const bytes = [];
	while (n >= 128n) {
		bytes.push(Number(n & 127n) | 128);
		n >>= 7n;
	}
	bytes.push(Number(n));
	return Buffer.from(bytes);
}
function integer(field, value) {
	return Buffer.concat([varint(field * 8), varint(value)]);
}
function bytes(field, value) {
	const data = typeof value === "string" ? Buffer.from(value) : Buffer.from(value);
	return Buffer.concat([
		varint(field * 8 + 2),
		varint(data.length),
		data
	]);
}
function fields(data) {
	const result = /* @__PURE__ */ new Map();
	let offset = 0;
	function read() {
		let n = 0n;
		for (let i = 0; i < 10; i++) {
			const b = data[offset++];
			if (b === void 0 || i === 9 && b > 1) throw new MuseProtocolError("Invalid protobuf varint");
			n |= BigInt(b & 127) << BigInt(i * 7);
			if (!(b & 128)) return n;
		}
		throw new MuseProtocolError("Invalid protobuf varint");
	}
	while (offset < data.length) {
		const key = read();
		const field = Number(key >> 3n);
		const wire = Number(key & 7n);
		if (field < 1 || field > 536870911 || field >= 19e3 && field <= 19999) throw new MuseProtocolError("Invalid protobuf field");
		let value;
		if (wire === 0) value = read();
		else if (wire === 2 || wire === 1 || wire === 5) {
			const size = wire === 2 ? read() : BigInt(wire === 1 ? 8 : 4);
			if (size > BigInt(data.length - offset)) throw new MuseProtocolError("Truncated protobuf field");
			value = data.subarray(offset, offset + Number(size));
			offset += Number(size);
			if (wire !== 2) continue;
		} else throw new MuseProtocolError("Unsupported protobuf wire type");
		const values = result.get(field) ?? [];
		values.push(value);
		result.set(field, values);
	}
	return result;
}
function getBytes(message, field) {
	const value = message.get(field)?.at(-1);
	if (value === void 0) return Buffer.alloc(0);
	if (!Buffer.isBuffer(value)) throw new MuseProtocolError("Expected protobuf bytes");
	return value;
}
function getInt(message, field, fallback = 0n) {
	const value = message.get(field)?.at(-1);
	if (value === void 0) return fallback;
	if (typeof value !== "bigint") throw new MuseProtocolError("Expected protobuf integer");
	return value;
}
function requestFrame(id, method, path, body, headers, end = true) {
	const request = Buffer.concat([
		bytes(1, method),
		bytes(2, path),
		...Object.entries(headers).map(([k, v]) => bytes(3, Buffer.concat([bytes(1, k), bytes(2, v)]))),
		bytes(4, body),
		integer(5, Number(end))
	]);
	return bytes(2, Buffer.concat([integer(1, id), bytes(2, request)]));
}
function bodyChunkFrame(id, body, end) {
	return bytes(2, Buffer.concat([integer(1, id), bytes(4, Buffer.concat([bytes(1, body), integer(2, Number(end))]))]));
}
function resetFrame(id) {
	return bytes(2, Buffer.concat([integer(1, id), bytes(5, integer(1, 1))]));
}
function responseFrame(data) {
	const frame = fields(getBytes(fields(data), 1));
	const rawId = getInt(frame, 1);
	if (rawId < 1n || rawId > BigInt(Number.MAX_SAFE_INTEGER)) throw new MuseProtocolError("Invalid stream ID");
	const streamId = Number(rawId);
	if ([
		2,
		3,
		4,
		5
	].filter((k) => frame.has(k)).length !== 1) throw new MuseProtocolError("Ambiguous service frame");
	if (frame.has(3)) {
		const response = fields(getBytes(frame, 3));
		const status = Number(getInt(response, 1));
		if (status < 100 || status > 599) throw new MuseProtocolError("Invalid response status");
		return {
			streamId,
			kind: "response",
			status,
			body: getBytes(response, 3),
			end: getInt(response, 4) !== 0n
		};
	}
	if (frame.has(4)) {
		const chunk = fields(getBytes(frame, 4));
		return {
			streamId,
			kind: "chunk",
			body: getBytes(chunk, 1),
			end: getInt(chunk, 2) !== 0n
		};
	}
	if (frame.has(5)) {
		const reset = fields(getBytes(frame, 5));
		return {
			streamId,
			kind: "reset",
			body: Buffer.alloc(0),
			end: true,
			reason: getBytes(reset, 2).toString()
		};
	}
	throw new MuseProtocolError("Unexpected server request");
}
const MAX_CHUNK = 65489;
function frameChunks(data, id = randomBytes(8).readBigUInt64BE()) {
	const total = Math.max(1, Math.ceil(data.length / MAX_CHUNK));
	if (total > 256) throw new MuseProtocolError("Noise message exceeds size limit");
	return Array.from({ length: total }, (_, i) => Buffer.concat([
		integer(1, id),
		integer(2, i),
		integer(3, total),
		bytes(4, data.subarray(i * MAX_CHUNK, (i + 1) * MAX_CHUNK))
	]));
}
var FrameAssembler = class {
	pending = /* @__PURE__ */ new Map();
	dead = false;
	decode(data) {
		if (this.dead) throw new MuseProtocolError("Noise decoder unavailable");
		try {
			const message = fields(data);
			const id = getInt(message, 1);
			const index = Number(getInt(message, 2));
			const total = Number(getInt(message, 3, 1n));
			const payload = getBytes(message, 4);
			if (total < 1 || total > 256 || index < 0 || index >= total || payload.length > MAX_CHUNK) throw new MuseProtocolError("Invalid Noise chunk");
			for (const [key, value] of this.pending) if (Date.now() - value.created > 6e4) this.pending.delete(key);
			let assembly = this.pending.get(id);
			if (!assembly) {
				if (this.pending.size >= 16) throw new MuseProtocolError("Too many pending Noise messages");
				assembly = {
					total,
					chunks: /* @__PURE__ */ new Map(),
					created: Date.now()
				};
				this.pending.set(id, assembly);
			}
			if (assembly.total !== total || assembly.chunks.has(index)) throw new MuseProtocolError("Inconsistent Noise chunks");
			assembly.chunks.set(index, payload);
			if (assembly.chunks.size !== total) return;
			this.pending.delete(id);
			return Buffer.concat(Array.from({ length: total }, (_, i) => assembly.chunks.get(i)));
		} catch (error) {
			this.dead = true;
			this.pending.clear();
			throw error;
		}
	}
};
// src/connection.ts
var BodyQueue = class {
	chunks = [];
	size = 0;
	ended = false;
	error;
	wake;
	push(chunk) {
		if (!chunk.length || this.ended) return true;
		if (this.size + chunk.length > 4194304) return false;
		this.chunks.push(chunk);
		this.size += chunk.length;
		this.wake?.();
		return true;
	}
	end(error) {
		this.ended = true;
		this.error = error;
		if (error) {
			this.chunks = [];
			this.size = 0;
		}
		this.wake?.();
	}
	async *[Symbol.asyncIterator]() {
		while (true) {
			if (this.error) throw this.error;
			const chunk = this.chunks.shift();
			if (chunk) {
				this.size -= chunk.length;
				yield chunk;
			} else if (this.ended) return;
			else await new Promise((resolve) => {
				this.wake = resolve;
			});
		}
	}
};
const MAX_INLINE_REQUEST_BYTES = 65536;
const REQUEST_CHUNK_BYTES = 16384;
/** Internal multiplexed HTTP-over-Noise connection. */
var NoiseConnection = class NoiseConnection {
	socket;
	sendCipher;
	receiveCipher;
	assembler = new FrameAssembler();
	pending = /* @__PURE__ */ new Map();
	nextId = 1;
	dead = false;
	heartbeat;
	pong = true;
	constructor(socket) {
		this.socket = socket;
	}
	static connect(url, token) {
		return new Promise((resolve, reject) => {
			const socket = new WebSocket(url, {
				headers: {
					Authorization: `Bearer ${token}`,
					"User-Agent": "muse-client/0.1.0"
				},
				handshakeTimeout: 2e4,
				maxPayload: 4194304,
				perMessageDeflate: false,
				followRedirects: false
			});
			const connection = new NoiseConnection(socket);
			const handshake = new NoiseInitiator();
			let established = false;
			const timer = setTimeout(() => fail(new MuseError("Noise handshake timed out")), 2e4);
			function fail(error) {
				clearTimeout(timer);
				connection.fail(error);
				reject(error);
			}
			socket.on("error", () => fail(new MuseError("Muse WebSocket connection failed")));
			socket.on("unexpected-response", (_request, response) => {
				response.resume();
				fail(new MuseHttpError(response.statusCode ?? 0, "/v1/noise"));
			});
			socket.on("close", () => fail(new MuseError("Muse connection closed")));
			socket.on("open", () => {
				try {
					socket.send(handshake.message1());
				} catch (error) {
					fail(asError(error));
				}
			});
			socket.on("pong", () => {
				connection.pong = true;
			});
			socket.on("message", (raw, binary) => {
				try {
					if (!binary) throw new MuseProtocolError("Expected binary Noise message");
					const data = Buffer.isBuffer(raw) ? raw : Buffer.from(raw instanceof ArrayBuffer ? new Uint8Array(raw) : Buffer.concat(raw));
					if (!established) {
						handshake.receiveMessage2(data);
						const keys = handshake.finish();
						connection.sendCipher = keys.send;
						connection.receiveCipher = keys.receive;
						socket.send(keys.message);
						established = true;
						clearTimeout(timer);
						connection.heartbeat = setInterval(() => {
							if (!connection.pong) {
								fail(new MuseError("Muse heartbeat timed out"));
								return;
							}
							connection.pong = false;
							socket.ping();
						}, 2e4);
						connection.heartbeat.unref();
						resolve(connection);
					} else connection.receive(data);
				} catch (error) {
					fail(asError(error));
				}
			});
		});
	}
	receive(data) {
		const envelope = this.assembler.decode(this.receiveCipher.decrypt(data));
		if (!envelope) return;
		const frame = responseFrame(envelope);
		const pending = this.pending.get(frame.streamId);
		if (!pending) return;
		if (frame.kind === "reset") {
			this.finish(frame.streamId, new MuseError("Muse reset the request stream"));
			return;
		}
		if (frame.kind === "response") {
			if (pending.status !== void 0) throw new MuseProtocolError("Duplicate response headers");
			pending.status = frame.status;
			clearTimeout(pending.headersTimer);
			pending.resolve(frame.status);
		} else if (pending.status === void 0) throw new MuseProtocolError("Body arrived before headers");
		if (!pending.queue.push(frame.body)) {
			this.finish(frame.streamId, new MuseError("Response consumer is too slow"));
			this.reset(frame.streamId);
			return;
		}
		if (frame.end) this.finish(frame.streamId);
	}
	finish(id, error) {
		const pending = this.pending.get(id);
		if (!pending) return;
		this.pending.delete(id);
		pending.cleanup();
		if (error) pending.reject(error);
		else if (pending.status === void 0) pending.reject(new MuseProtocolError("Response ended before headers"));
		pending.queue.end(error);
	}
	async transmit(data) {
		if (this.dead || !this.sendCipher || this.socket.readyState !== WebSocket.OPEN) throw new MuseError("Muse is not connected");
		if (this.socket.bufferedAmount > 4194304) throw new MuseError("Muse outbound buffer is full");
		for (const frame of frameChunks(data)) try {
			if (this.dead) throw new MuseError("Muse connection is closed");
			await new Promise((resolve, reject) => {
				this.socket.send(this.sendCipher.encrypt(frame), (error) => {
					if (error) reject(new MuseError("Muse send failed"));
					else resolve();
				});
			});
		} catch (error) {
			this.fail(asError(error));
			throw error;
		}
	}
	reset(id) {
		this.transmit(resetFrame(id)).catch((error) => this.fail(asError(error)));
	}
	async upload(id, path, encoded) {
		const chunked = encoded.length > MAX_INLINE_REQUEST_BYTES;
		await this.transmit(requestFrame(id, "POST", path, chunked ? Buffer.alloc(0) : encoded, {
			"Content-Type": "application/json",
			accept: "application/x-ndjson",
			"x-request-id": randomUUID(),
			"x-app-id": "hatch-web"
		}, !chunked));
		if (chunked) for (let offset = 0; offset < encoded.length; offset += REQUEST_CHUNK_BYTES) {
			if (!this.pending.has(id)) return;
			const part = encoded.subarray(offset, offset + REQUEST_CHUNK_BYTES);
			await this.transmit(bodyChunkFrame(id, part, offset + part.length === encoded.length));
		}
	}
	async open(path, body, options = {}) {
		if (this.dead) throw new MuseError("Muse connection is closed");
		options.signal?.throwIfAborted();
		if (this.pending.size >= 64) throw new MuseError("Too many concurrent Muse requests");
		const encoded = Buffer.from(JSON.stringify(body));
		if (encoded.length > 4194304) throw new MuseError("Muse request body is too large");
		const id = this.nextId++;
		const queue = new BodyQueue();
		const close = () => {
			if (!this.pending.has(id)) return;
			this.finish(id, new MuseError("Muse request cancelled"));
			this.reset(id);
		};
		return {
			status: await new Promise((resolve, reject) => {
				const headersTimer = setTimeout(() => {
					this.finish(id, new MuseError("Muse response headers timed out"));
					this.reset(id);
				}, 2e4);
				this.pending.set(id, {
					queue,
					resolve,
					reject,
					headersTimer,
					cleanup: () => {
						clearTimeout(headersTimer);
						options.signal?.removeEventListener("abort", close);
					}
				});
				options.signal?.addEventListener("abort", close, { once: true });
				this.upload(id, path, encoded).catch((error) => {
					if (!this.pending.has(id)) return;
					this.finish(id, asError(error));
					this.reset(id);
				});
			}),
			body: queue,
			close
		};
	}
	fail(error) {
		if (this.dead) return;
		this.dead = true;
		clearInterval(this.heartbeat);
		for (const id of this.pending.keys()) this.finish(id, error);
		this.socket.terminate();
	}
	close() {
		this.fail(new MuseError("Muse connection closed by client"));
	}
};
function asError(error) {
	return error instanceof Error ? error : new MuseError("Muse protocol failed");
}
// src/events.ts
/** Internal NDJSON decoder: preserves split UTF-8 characters and ignores replayed sequences. */
async function* decodeChatEvents(body) {
	const decoder = new TextDecoder("utf-8", { fatal: true });
	let buffer = "";
	let sequence = 0;
	function parse(line) {
		if (!line.trim()) return;
		if (Buffer.byteLength(line) > 1048576) throw new MuseProtocolError("Chat event exceeds size limit");
		const raw = object(JSON.parse(line));
		if (raw.type !== "event") return;
		if (typeof raw.seq === "number" && raw.seq > 0) {
			if (raw.seq <= sequence) return;
			sequence = raw.seq;
		}
		return {
			type: "event",
			event: requiredString(raw.event, "event name"),
			seq: typeof raw.seq === "number" ? raw.seq : void 0,
			payload: object(raw.payload ?? {}),
			raw
		};
	}
	for await (const chunk of body) {
		buffer += decoder.decode(chunk, { stream: true });
		let offset;
		while ((offset = buffer.indexOf("\n")) >= 0) {
			const event = parse(buffer.slice(0, offset));
			buffer = buffer.slice(offset + 1);
			if (event) yield event;
		}
		if (Buffer.byteLength(buffer) > 1048576) throw new MuseProtocolError("Chat event exceeds size limit");
	}
	buffer += decoder.decode();
	const last = parse(buffer);
	if (last) yield last;
}
// src/turn.ts
const QUIET_MS = 3e3;
const MAX_TEXT_BYTES = 65536;
const TERMINAL = /* @__PURE__ */ new Set([
	"completed",
	"failed",
	"errored",
	"cancelled",
	"canceled"
]);
const MESSAGE_EVENTS = /* @__PURE__ */ new Set([
	"delta.message_start",
	"delta.text_append",
	"delta.message_done",
	"message.assistant"
]);
const STATUS_EVENTS = /* @__PURE__ */ new Set(["agent.status", "task.status"]);
const string = (value) => typeof value === "string" && value ? value : void 0;
const clean = (text) => text.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "");
const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value) ? value : void 0;
function identifier(value) {
	const id = string(value);
	if (id && Buffer.byteLength(id) > 512) throw new MuseProtocolError("Muse returned an oversized chat identifier");
	return id;
}
function eventIds(event, includeParents = true) {
	const ids = /* @__PURE__ */ new Set();
	const keys = [
		"message_id",
		"id",
		"task_id",
		...includeParents ? ["reply_to_message_id", "parent_message_id"] : []
	];
	for (const key of keys) {
		const id = identifier(event.payload[key]);
		if (id) ids.add(`${key === "task_id" ? "task" : "message"}:${id}`);
	}
	const id = identifier(event.raw.message_id);
	if (id) ids.add(`message:${id}`);
	return ids;
}
function acknowledgementIds(ack) {
	const ids = new Set([identifier(ack.messageId), identifier(ack.replyToMessageId)].filter((id) => !!id));
	if (!ids.size) throw new MuseProtocolError("Muse acknowledgement omitted the user message ID");
	return ids;
}
/** Bounded replay history. Share across sequential turns in an exclusively owned side chat. */
var ReplayScope = class {
	limit;
	ids = /* @__PURE__ */ new Set();
	constructor(limit = 2048) {
		this.limit = limit;
		if (!Number.isSafeInteger(limit) || limit < 1) throw new MuseError("Replay limit must be a positive integer");
	}
	has(id) {
		return this.ids.has(id);
	}
	retire(ids) {
		for (const id of ids) {
			this.ids.add(id);
			if (this.ids.size > this.limit) this.ids.delete(this.ids.values().next().value);
		}
	}
	retireRequest(ack) {
		this.retire([...acknowledgementIds(ack)].map((id) => `message:${id}`));
	}
	observeIdle(event, sessionId) {
		if ((event.payload.session_id ?? event.raw.session_id) === sessionId && (STATUS_EVENTS.has(event.event) || MESSAGE_EVENTS.has(event.event))) this.retire(eventIds(event));
	}
};
/** Extract only assistant text from a structured transcript. */
function transcriptText(value, messageId) {
	if (typeof value === "string") return value;
	const messages = record(value)?.messages;
	if (!Array.isArray(messages)) return "";
	const message = messages.map(record).filter((m) => m?.role === "assistant" && (!messageId || m.id === messageId)).at(-1);
	if (!Array.isArray(message?.content)) return "";
	return message.content.map(record).filter((item) => item?.type === "text" && typeof item.text === "string").map((item) => item.text).join("\n");
}
/**
* Tracks one request. Create before sending, feed subscription events, then acknowledge.
* Times use performance.now() milliseconds. A message's done flag does not end a turn.
*/
var MuseTurn = class {
	options;
	session;
	acked = false;
	active = false;
	finished = false;
	activity;
	last = performance.now();
	userIds = /* @__PURE__ */ new Set();
	messages = /* @__PURE__ */ new Map();
	pending = [];
	pendingBytes = 0;
	observed = /* @__PURE__ */ new Set();
	runningTasks = /* @__PURE__ */ new Set();
	ignored = /* @__PURE__ */ new Set();
	constructor(options = {}) {
		this.options = options;
		this.session = options.sessionId;
		if (options.ownsChat && !options.sessionId) throw new MuseError("An owned chat requires a session ID");
	}
	get sessionId() {
		return this.session;
	}
	get acknowledged() {
		return this.acked;
	}
	get busy() {
		return this.active;
	}
	get taskFinished() {
		return this.finished;
	}
	get activityCode() {
		return this.activity;
	}
	get lastActivity() {
		return this.last;
	}
	/** Snapshot; mutating the returned map cannot change this turn. */
	get replies() {
		return new Map(this.messages);
	}
	acknowledge(ack) {
		if (this.acked) throw new MuseError("Turn is already acknowledged");
		const ids = acknowledgementIds(ack);
		const result = record(ack.raw.result) ?? ack.raw;
		const session = identifier(result.session_id);
		if (this.options.ownsChat && (session !== this.session || result.is_thread !== true)) throw new MuseProtocolError("Muse did not acknowledge the dedicated side chat");
		if (session && this.session && session !== this.session) throw new MuseProtocolError("Muse acknowledged a different chat");
		this.session ??= session;
		this.userIds = ids;
		this.acked = true;
		const pending = this.pending;
		this.pending = [];
		this.pendingBytes = 0;
		return pending.flatMap((event) => this.feed(event));
	}
	feed(event) {
		if (!MESSAGE_EVENTS.has(event.event) && !STATUS_EVENTS.has(event.event)) return [];
		const session = identifier(event.payload.session_id ?? event.raw.session_id);
		if (this.options.ownsChat ? session !== this.session : session && this.session && session !== this.session) return [];
		const ids = eventIds(event);
		if (this.options.ownsChat) {
			const ownIds = eventIds(event, false);
			if ([...ownIds].some((id) => this.options.replayScope?.has(id))) return [];
			if (this.acked && [...ids].some((id) => !ownIds.has(id) && !this.userIds.has(id.slice(8)) && this.options.replayScope?.has(id))) return [];
			for (const id of ids) this.observed.add(id);
			if (this.observed.size > 256) throw new MuseProtocolError("Too many identifiers for one turn");
		}
		if (!this.acked) {
			const bytes = Buffer.byteLength(JSON.stringify(event));
			if (this.pending.length >= 64 || this.pendingBytes + bytes > MAX_TEXT_BYTES) throw new MuseProtocolError("Too many chat events before acknowledgement");
			this.pending.push(structuredClone(event));
			this.pendingBytes += bytes;
			return [];
		}
		return STATUS_EVENTS.has(event.event) ? this.status(event) : this.message(event);
	}
	status(event) {
		const p = event.payload;
		const parent = identifier(p.reply_to_message_id ?? p.parent_message_id);
		const reply = this.messages.get(identifier(p.message_id) ?? "");
		const parentLinked = !!parent && (this.userIds.has(parent) || this.messages.get(parent)?.bound === true);
		if (!this.options.ownsChat && parent && !parentLinked) return [];
		const linked = parentLinked || reply?.bound === true;
		const task = identifier(p.task_id);
		if (!this.options.ownsChat && !linked && !(task && this.runningTasks.has(task))) return [];
		const status = string(p.status);
		const activity = typeof p.activity_code === "string" ? p.activity_code : void 0;
		const terminal = !!status && TERMINAL.has(status);
		const wasFinished = this.finished;
		if (event.event === "task.status") {
			if (terminal && this.options.ownsChat && !linked && !(task && this.runningTasks.has(task))) return [];
			if (status === "running" && task) {
				if (this.runningTasks.size >= 256 && !this.runningTasks.has(task)) throw new MuseProtocolError("Too many tasks for one turn");
				this.runningTasks.add(task);
			}
			if (terminal && task) this.runningTasks.delete(task);
			if (status) this.finished = terminal && this.runningTasks.size === 0;
		}
		if (activity !== void 0) {
			this.active = ![
				"",
				"online",
				"idle"
			].includes(activity) && !TERMINAL.has(activity);
			if (event.event === "agent.status") this.activity = activity;
		} else if (status) this.active = status !== "idle" && !terminal;
		if (this.runningTasks.size) {
			this.active = true;
			this.finished = false;
		} else if (event.event === "task.status" && this.finished) this.active = false;
		this.last = performance.now();
		if (event.event === "agent.status" && !this.finished) return [Object.freeze({
			type: "agent-status",
			activityCode: activity,
			activityText: typeof p.activity_text === "string" ? clean(p.activity_text) : void 0
		})];
		return this.finished && !wasFinished ? [Object.freeze({ type: "task-finished" })] : [];
	}
	message(event) {
		const p = event.payload;
		const id = identifier(p.message_id ?? event.raw.message_id ?? p.id);
		if (!id || p.role === "user" || this.userIds.has(id)) return [];
		const parent = identifier(p.reply_to_message_id ?? p.parent_message_id);
		let reply = this.messages.get(id);
		if (this.ignored.has(id)) return [];
		if (parent && !this.userIds.has(parent) && !this.messages.has(parent) && !(this.options.ownsChat && parent === id)) {
			if (!reply) {
				this.ignored.add(id);
				if (this.ignored.size > 256) this.ignored.delete(this.ignored.values().next().value);
			}
			return [];
		}
		if (!reply) {
			if (this.messages.size >= 32) throw new MuseProtocolError("Too many messages for one turn");
			reply = {
				type: "reply",
				messageId: id,
				text: "",
				streamed: "",
				sources: [],
				done: false,
				bound: false
			};
		}
		const bound = reply.bound || !!this.options.ownsChat || !!parent && (this.userIds.has(parent) || this.messages.get(parent)?.bound === true);
		let { text, streamed, done, sources } = reply;
		if (event.event === "delta.text_append" && typeof p.text === "string" && !done) {
			const delta = clean(p.text);
			text += delta;
			streamed += delta;
		}
		if (event.event === "delta.message_done" || event.event === "message.assistant") {
			let final = p.display_text;
			if (typeof final !== "string") {
				final = transcriptText(p.transcript, id);
				if (!final && typeof p.transcript !== "string") final = p.content;
			}
			if (typeof final === "string") text = clean(final);
			if (Array.isArray(p.resources)) sources = Object.freeze(p.resources.map(record).filter((r) => typeof r?.uri === "string" && /^https?:\/\//.test(r.uri)).slice(0, 20).map((r) => Object.freeze({ label: typeof r.label === "string" ? clean(r.label) : "", uri: clean(r.uri) })));
			if (event.event === "delta.message_done" || p.display_text_ready !== false) done = true;
		}
		if (Buffer.byteLength(text) > MAX_TEXT_BYTES || Buffer.byteLength(streamed) > MAX_TEXT_BYTES) throw new MuseProtocolError("Muse returned more than 64 KiB of reply text");
		const next = Object.freeze({
			type: "reply",
			messageId: id,
			text,
			streamed,
			sources,
			done,
			bound
		});
		this.messages.set(id, next);
		if (bound) this.last = performance.now();
		return [next];
	}
	/** Earliest possible completion check, in milliseconds; Infinity means more events are needed. */
	completionDelay(now = performance.now()) {
		if (!this.acked || this.active) return 1e400;
		const replies = [...this.messages.values()].filter((reply) => reply.bound);
		if (replies.some((reply) => !reply.done)) return 1e400;
		if (replies.some((reply) => reply.text.trim())) return this.finished ? 0 : Math.max(0, this.last + QUIET_MS - now);
		return this.finished ? Math.max(0, this.last + (replies.length ? 1e3 : QUIET_MS) - now) : 1e400;
	}
	complete(now = performance.now()) {
		return this.completionDelay(now) === 0;
	}
	retire() {
		if (!this.options.ownsChat || !this.options.replayScope) return;
		this.options.replayScope.retire(this.observed);
		this.options.replayScope.retire([...this.userIds].map((id) => `message:${id}`));
		for (const event of this.pending) this.options.replayScope.retire(eventIds(event));
	}
};
const IMAGE_MIME_TYPES = /* @__PURE__ */ new Set([
	"image/jpeg",
	"image/png",
	"image/gif",
	"image/webp"
]);
function fileMimeType(file) {
	if (file.type) return file.type;
	if (!file.name.includes(".")) return "";
	return {
		jpg: "image/jpeg",
		jpeg: "image/jpeg",
		png: "image/png",
		webp: "image/webp",
		gif: "image/gif"
	}[file.name.split(".").at(-1).toLowerCase()] ?? "";
}
function validateMessage(message, images = []) {
	if (!Array.isArray(images)) throw new MuseError("Images must be an array");
	if (!message.trim() && !images.length) throw new MuseError("Message must not be empty");
	let encodedBytes = 0;
	for (const image of images) {
		const file = image instanceof File;
		if (file ? !image.size : !image || !(image.data instanceof Uint8Array) || !image.data.byteLength) throw new MuseError("Image data must be a non-empty Uint8Array or File");
		const filename = file ? image.name : image.filename;
		const mimeType = file ? fileMimeType(image) : image.mimeType;
		if (typeof filename !== "string" || !filename.trim()) throw new MuseError("Image filename must not be empty");
		if (!IMAGE_MIME_TYPES.has(mimeType)) throw new MuseError("Images must be JPEG, PNG, GIF or WebP; set File.type if it cannot be inferred");
		const size = file ? image.size : image.data.byteLength;
		if (size > 2097152) throw new MuseError("Each image must be 2 MiB or less");
		encodedBytes += 4 * Math.ceil(size / 3);
		if (encodedBytes > 4194304) throw new MuseError("Muse request body is too large; resize or compress images");
	}
}
async function chatRequest(message, options) {
	validateMessage(message, options.images);
	const files = await Promise.all((options.images ?? []).map(async (image) => ({
		type: "image",
		mime_type: image instanceof File ? fileMimeType(image) : image.mimeType,
		filename: image instanceof File ? image.name : image.filename,
		data_base64: (image instanceof File ? Buffer.from(await image.arrayBuffer()) : Buffer.from(image.data)).toString("base64")
	})));
	const body = {
		message,
		output_modality: "text",
		...options.sessionId ? { session_id: options.sessionId } : {},
		...files.length ? { items: [...message.trim() ? [{
			type: "text",
			text: message
		}] : [], ...files] } : {}
	};
	if (Buffer.byteLength(JSON.stringify(body)) > 4194304) throw new MuseError("Muse request body is too large; shorten the text or resize images");
	return body;
}
// src/turn-stream.ts
async function until(pending, ms, signal) {
	signal.throwIfAborted();
	let timer;
	let aborted;
	try {
		return await Promise.race([pending, new Promise((resolve, reject) => {
			if (Number.isFinite(ms)) timer = setTimeout(() => resolve(void 0), ms);
			aborted = () => reject(signal.reason);
			signal.addEventListener("abort", aborted, { once: true });
		})]);
	} finally {
		clearTimeout(timer);
		if (aborted) signal.removeEventListener("abort", aborted);
	}
}
/** Internal orchestration, kept independent of the transport for lifecycle tests. */
async function* followTurn(client, message, options = {}) {
	validateMessage(message, options.images);
	const timeoutMs = options.timeoutMs ?? 12e4;
	if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 0x7fffffff) throw new MuseError("Chat timeout must be a positive integer no greater than 2147483647");
	const turn = new MuseTurn(options);
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(new MuseError("Muse reply timed out")), timeoutMs);
	const signal = options.signal ? AbortSignal.any([options.signal, controller.signal]) : controller.signal;
	let events;
	let iterator;
	try {
		signal.throwIfAborted();
		events = await client.subscribe({
			sessionId: options.sessionId,
			signal
		});
		iterator = events[Symbol.asyncIterator]();
		let next = iterator.next().then((value) => ({
			kind: "event",
			value
		}));
		next.catch(() => {});
		const ack = client.sendMessage(message, {
			sessionId: options.sessionId,
			images: options.images,
			signal
		}).then((value) => ({
			kind: "ack",
			value
		}));
		ack.catch(() => {});
		while (true) {
			const result = await until(turn.acknowledged ? next : Promise.race([next, ack]), turn.completionDelay(), signal);
			if (result === void 0) return;
			const debug = process.env.MUSE_DEBUG === "1";
			let updates;
			if (result.kind === "ack") {
				if (debug) {
					const r = result.value.raw.result ?? result.value.raw;
					console.error(`[MuseTurn] ack msg=${result.value.messageId} replyTo=${result.value.replyToMessageId ?? "-"} session=${String(r.session_id ?? "-")} is_thread=${String(r.is_thread ?? "-")}`);
				}
				updates = turn.acknowledge(result.value);
			} else {
				if (result.value.done) {
					if (turn.complete()) return;
					throw new MuseError("Muse subscription ended before the reply completed");
				}
				const ev = result.value.value;
				updates = turn.feed(ev);
				if (debug) {
					const p = ev.payload;
					console.error(`[MuseTurn] ev=${ev.event} session=${String(p.session_id ?? ev.raw.session_id ?? "-")} msg=${String(p.message_id ?? ev.raw.message_id ?? p.id ?? "-")} parent=${String(p.reply_to_message_id ?? p.parent_message_id ?? "-")} updates=${updates.map((u) => u.type === "reply" ? `reply(bound=${u.bound},done=${u.done},len=${u.text.length})` : u.type).join(",") || "none"}`);
				}
				next = iterator.next().then((value) => ({
					kind: "event",
					value
				}));
				next.catch(() => {});
			}
			for (const update of updates) {
				if (update.type !== "reply" || update.bound) yield update;
				signal.throwIfAborted();
			}
			if (turn.complete()) return;
		}
	} finally {
		clearTimeout(timer);
		controller.abort();
		events?.close();
		try {
			await iterator?.return?.();
		} finally {
			turn.retire();
		}
	}
}
// src/client.ts
/** A chat connection to a Muse VM. No local shell commands are registered. */
var MuseClient = class MuseClient {
	connection;
	vm;
	replayScope = new ReplayScope();
	ownedChats = /* @__PURE__ */ new Set();
	constructor(connection, vm) {
		this.connection = connection;
		this.vm = vm;
	}
	static async connect(options) {
		const account = new MuseAccount(options);
		for (let attempt = 0;; attempt++) {
			const vms = await account.listVMs();
			const vm = options.vmId ? vms.find((v) => v.id === options.vmId) : vms.find((v) => v.isDefault) ?? vms[0];
			if (!vm) throw new MuseError(options.vmId ? "Requested Muse VM was not found" : "No Muse VM available");
			const host = account.credentials.noiseHost || "hatch.metaaivm.com";
			if (/[\s/@?#\\]/.test(host)) throw new MuseError("Invalid Noise host");
			const url = `wss://${host}/v1/noise?vm_id=${encodeURIComponent(vm.id)}`;
			try {
				const connection = await NoiseConnection.connect(url, vm.authToken);
				const { authToken: _, ...publicVM } = vm;
				return new MuseClient(connection, publicVM);
			} catch (error) {
				if (attempt === 0 && error instanceof MuseHttpError && [401, 403].includes(error.status)) continue;
				throw error;
			}
		}
	}
	async sendMessage(message, options = {}) {
		const timeout = AbortSignal.timeout(6e4);
		const signal = options.signal ? AbortSignal.any([timeout, options.signal]) : timeout;
		signal.throwIfAborted();
		const body = await chatRequest(message, options);
		signal.throwIfAborted();
		const response = await this.connection.open("/chat/stream", body, { signal });
		try {
			if (response.status < 200 || response.status >= 300) throw new MuseHttpError(response.status, "/chat/stream");
			const chunks = [];
			let size = 0;
			for await (const chunk of response.body) {
				size += chunk.length;
				if (size > 1048576) throw new MuseProtocolError("Chat acknowledgement exceeds size limit");
				chunks.push(chunk);
			}
			const raw = object(JSON.parse(Buffer.concat(chunks).toString()));
			const result = object(raw.result ?? raw);
			return {
				messageId: requiredString(result.message_id, "message acknowledgement ID"),
				replyToMessageId: typeof result.reply_to_message_id === "string" ? result.reply_to_message_id : void 0,
				raw
			};
		} finally {
			response.close();
		}
	}
	/** Follow one request through its replies. Side chats must already exist.
	* Only bound replies are yielded; ownsChat allows parentless replies in an exclusive side chat.
	*/
	async *chat(message, options = {}) {
		const owned = options.ownsChat ? options.sessionId : void 0;
		if (owned && this.ownedChats.has(owned)) throw new MuseError("An owned chat already has an active turn");
		if (owned) this.ownedChats.add(owned);
		try {
			yield* followTurn(this, message, {
				...options,
				replayScope: options.replayScope ?? this.replayScope
			});
		} finally {
			if (owned) this.ownedChats.delete(owned);
		}
	}
	/** Opens the subscription before resolving; call this before sendMessage().
	* Events may include activity from other clients. This is not a per-turn stream.
	*/
	async subscribe(options = {}) {
		const response = await this.connection.open("/chat/subscribe", options.sessionId ? { session_id: options.sessionId } : {}, options);
		if (response.status < 200 || response.status >= 300) {
			response.close();
			throw new MuseHttpError(response.status, "/chat/subscribe");
		}
		let consumed = false;
		return {
			close: response.close,
			[Symbol.asyncIterator]: async function* () {
				if (consumed) throw new MuseError("Subscription supports one consumer");
				consumed = true;
				try {
					yield* decodeChatEvents(response.body);
				} finally {
					response.close();
				}
			}
		};
	}
	close() {
		this.connection.close();
	}
	[Symbol.dispose]() {
		this.close();
	}
};
export { MuseAccount, MuseClient, MuseError, MuseHttpError, MuseProtocolError, MuseTurn, ReplayScope, transcriptText };

//# sourceMappingURL=index.mjs.map