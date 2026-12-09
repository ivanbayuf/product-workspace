// src/errors.ts
var MuseError = class extends Error {
	name = "MuseError";
};
var MuseHttpError = class extends MuseError {
	status;
	endpoint;
	name = "MuseHttpError";
	constructor(status, endpoint) {
		super(`Muse ${endpoint} returned HTTP ${status}`);
		this.status = status;
		this.endpoint = endpoint;
	}
};
var MuseProtocolError = class extends MuseError {
	name = "MuseProtocolError";
};
// src/api.ts
function object(value) {
	if (!value || typeof value !== "object" || Array.isArray(value)) throw new MuseProtocolError("Expected JSON object");
	return value;
}
function requiredString(value, label) {
	if (typeof value !== "string" || !value) throw new MuseProtocolError(`Missing ${label}`);
	return value;
}
var MuseAccount = class {
	options;
	current;
	refreshing;
	constructor(options) {
		this.options = options;
		this.current = { ...options.credentials };
		requiredString(this.current.accessToken, "access token");
		requiredString(this.current.deviceId, "device ID");
		if (this.current.sdkTokenHint && this.current.sdkToken && this.current.sdkTokenHint !== this.current.sdkToken.trim().slice(0, 12)) options.onWarning?.("The SDK token has changed since pairing. Refreshing device credentials does not change the SDK token associated with this device. Run cli unpair, then cli pair with the new token.");
	}
	get credentials() {
		return { ...this.current };
	}
	async call(path, token, body) {
		const root = new URL(this.current.apiUrl || "https://api.muse.ai");
		if (root.protocol !== "https:" || root.username || root.password) throw new MuseError("Muse API requires HTTPS");
		const response = await (this.options.fetch ?? globalThis.fetch)(new URL(path, root), {
			method: body === void 0 ? "GET" : "POST",
			headers: {
				Authorization: `Bearer ${token}`,
				"X-API-Version": "1.0.0",
				"User-Agent": "muse-client/0.1.0",
				"Content-Type": "application/json"
			},
			body: body === void 0 ? void 0 : JSON.stringify(body),
			signal: AbortSignal.timeout(15e3),
			redirect: "error"
		});
		if (!response.ok) throw new MuseHttpError(response.status, path);
		return response.json();
	}
	refresh() {
		if (this.refreshing) return this.refreshing;
		this.refreshing = this.rotate().finally(() => {
			this.refreshing = void 0;
		});
		return this.refreshing;
	}
	async rotate() {
		const raw = requiredString(this.current.refreshToken, "refresh token").split(":").at(-1);
		const result = object(await this.call("/device_token/refresh", `hatch_refresh:${raw}`, {
			device_id: this.current.deviceId,
			...this.current.sdkToken ? { sdk_token: this.current.sdkToken } : {}
		}));
		const data = object(result.payload ?? result);
		const next = {
			...this.current,
			accessToken: requiredString(data.access_token, "refreshed access token"),
			refreshToken: requiredString(data.refresh_token, "refreshed refresh token"),
			savedAt: Math.floor(Date.now() / 1e3)
		};
		this.current = next;
		await this.options.onCredentials?.({ ...next });
		return { ...next };
	}
	async listVMs() {
		if (this.current.savedAt && Date.now() / 1e3 - this.current.savedAt >= 10800 && this.current.refreshToken) await this.refresh();
		let result;
		try {
			result = await this.call("/fetch_vms", this.current.accessToken);
		} catch (error) {
			if (!(error instanceof MuseHttpError) || error.status !== 401 || !this.current.refreshToken) throw error;
			await this.refresh();
			result = await this.call("/fetch_vms", this.current.accessToken);
		}
		const data = object(result);
		if (!Array.isArray(data.vm_list)) throw new MuseProtocolError("Muse response is missing vm_list");
		return data.vm_list.map((entry) => {
			const vm = object(entry);
			return {
				id: requiredString(vm.vm_id, "VM ID"),
				name: typeof vm.vm_name === "string" ? vm.vm_name : "",
				url: requiredString(vm.vm_ws_url ?? vm.vm_url, "VM URL"),
				authToken: requiredString(vm.vm_auth_token, "VM token"),
				isDefault: vm.default === true
			};
		});
	}
};
export { MuseHttpError as a, MuseError as i, object as n, MuseProtocolError as o, requiredString as r, MuseAccount as t };

//# sourceMappingURL=api-c4e1e092.mjs.map