import { SELF } from "cloudflare:test";
import { describe, expect, it } from "vite-plus/test";

const ADMIN_PATH = "/_panel-dev-9x2k";
const ADMIN_PASSWORD = "dev-admin-password-123";

function extractCookie(response: Response, name: string): string {
	const header = response.headers.get("Set-Cookie") ?? "";
	const match = new RegExp(`${name}=([^;]+)`).exec(header);
	if (!match) {
		throw new Error(`Expected cookie ${name} in Set-Cookie: ${header}`);
	}
	return `${name}=${match[1]}`;
}

async function loginAdmin(): Promise<string> {
	const res = await SELF.fetch(`https://example.com${ADMIN_PATH}/login`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ password: ADMIN_PASSWORD }),
		redirect: "manual",
	});
	expect(res.status).toBe(303);
	return extractCookie(res, "fn_admin");
}

describe("ForgNote core notepad & CLI flows", () => {
	it("redirects root to a 4-char unambiguous slug and serves robots.txt", async () => {
		const root = await SELF.fetch("https://example.com/", { redirect: "manual" });
		expect(root.status).toBe(302);
		const loc = root.headers.get("Location") ?? "";
		expect(loc).toMatch(/^\/[2-9a-hjkmnp-z]{4}$/);

		const robots = await SELF.fetch("https://example.com/robots.txt");
		expect(robots.status).toBe(200);
		expect(await robots.text()).toContain("Disallow: /");

		const logo = await SELF.fetch("https://example.com/logo.png");
		expect(logo.status).toBe(200);
		expect(logo.headers.get("Content-Type")).toBe("image/png");
		const logoBytes = new Uint8Array(await logo.arrayBuffer());
		expect(logoBytes[0]).toBe(0x89);
		expect(logoBytes[1]).toBe(0x50); // PNG signature

		const fav = await SELF.fetch("https://example.com/favicon.png");
		expect(fav.status).toBe(200);
		expect(fav.headers.get("Content-Type")).toBe("image/png");
	});

	it("renders minimalist editor HTML with valid JS and without leaking admin path", async () => {
		const res = await SELF.fetch("https://example.com/vmtest", {
			headers: { Accept: "text/html" },
		});
		expect(res.status).toBe(200);
		expect(res.headers.get("X-Robots-Tag")).toContain("noindex");
		const html = await res.text();
		expect(html).toContain('<textarea id="editor"');
		expect(html).not.toContain(ADMIN_PATH);
		expect(html).not.toContain("ADMIN_PATH");
		const scriptMatch = /<script>([\s\S]*?)<\/script>/.exec(html);
		expect(scriptMatch).not.toBeNull();
		// Ensure inline JS parses cleanly with zero syntax errors
		expect(() => new Function(scriptMatch![1])).not.toThrow();
	});

	it("supports full JSON note lifecycle, optimistic locking, and burn-on-empty", async () => {
		const put1 = await SELF.fetch("https://example.com/_api/notes/sync1", {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ content: "first line", baseVersion: 0 }),
		});
		expect(put1.status).toBe(200);
		const d1 = (await put1.json()) as { version: number; content: string; exists: boolean };
		expect(d1.exists).toBe(true);
		expect(d1.version).toBe(1);
		expect(d1.content).toBe("first line");

		// Stale baseVersion triggers 409 conflict
		const conflict = await SELF.fetch("https://example.com/_api/notes/sync1", {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ content: "stale write", baseVersion: 0 }),
		});
		expect(conflict.status).toBe(409);

		// Valid version increments
		const put2 = await SELF.fetch("https://example.com/_api/notes/sync1", {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ content: "second line", baseVersion: 1 }),
		});
		expect(put2.status).toBe(200);
		const d2 = (await put2.json()) as { version: number };
		expect(d2.version).toBe(2);

		// Empty content auto-deletes note
		const clear = await SELF.fetch("https://example.com/_api/notes/sync1", {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ content: "", baseVersion: 2 }),
		});
		expect(clear.status).toBe(200);
		const cleared = (await clear.json()) as { deleted: boolean };
		expect(cleared.deleted).toBe(true);

		const getAfter = await SELF.fetch("https://example.com/_api/notes/sync1");
		const afterData = (await getAfter.json()) as { exists: boolean; content: string };
		expect(afterData.exists).toBe(false);
		expect(afterData.content).toBe("");
	});

	it("supports curl / raw text read, write, and delete for intranet VMs", async () => {
		const write = await SELF.fetch("https://example.com/vmcli", {
			method: "PUT",
			headers: { "User-Agent": "curl/8.4.0", "X-Note-TTL": "3600" },
			body: "export HTTP_PROXY=http://10.0.0.1:8080\n",
		});
		expect(write.status).toBe(200);

		const readCurl = await SELF.fetch("https://example.com/vmcli", {
			headers: { "User-Agent": "curl/8.4.0" },
		});
		expect(readCurl.status).toBe(200);
		expect(readCurl.headers.get("Content-Type")).toContain("text/plain");
		expect(await readCurl.text()).toBe("export HTTP_PROXY=http://10.0.0.1:8080\n");

		const readRaw = await SELF.fetch("https://example.com/vmcli/raw");
		expect(readRaw.status).toBe(200);
		expect(await readRaw.text()).toBe("export HTTP_PROXY=http://10.0.0.1:8080\n");

		const del = await SELF.fetch("https://example.com/vmcli", {
			method: "DELETE",
			headers: { "User-Agent": "curl/8.4.0" },
		});
		expect(del.status).toBe(200);

		const readAfter = await SELF.fetch("https://example.com/vmcli/raw");
		expect(await readAfter.text()).toBe("");
	});

	it("enforces per-note password protection and readonly lock", async () => {
		const create = await SELF.fetch("https://example.com/_api/notes/secret1", {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				content: "db_pass=topsecret",
				password: "p1234",
				isReadonly: true,
			}),
		});
		expect(create.status).toBe(200);

		// Unauthenticated read is blocked
		const lockedApi = await SELF.fetch("https://example.com/_api/notes/secret1");
		expect(lockedApi.status).toBe(401);

		const lockedRaw = await SELF.fetch("https://example.com/secret1/raw");
		expect(lockedRaw.status).toBe(401);

		// CLI read with X-Note-Key succeeds
		const cliOk = await SELF.fetch("https://example.com/secret1/raw", {
			headers: { "X-Note-Key": "p1234" },
		});
		expect(cliOk.status).toBe(200);
		expect(await cliOk.text()).toBe("db_pass=topsecret");

		// Browser unlock endpoint issues cookie
		const unlock = await SELF.fetch("https://example.com/_api/notes/secret1/unlock", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ password: "p1234" }),
		});
		expect(unlock.status).toBe(200);
		const noteCookie = extractCookie(unlock, "fn_n_secret1");

		// Readonly prevents overwrite even when unlocked
		const roBlock = await SELF.fetch("https://example.com/_api/notes/secret1", {
			method: "PUT",
			headers: { "Content-Type": "application/json", Cookie: noteCookie },
			body: JSON.stringify({ content: "tampered", force: true }),
		});
		expect(roBlock.status).toBe(403);

		// Explicitly turning off readonly allows update
		const unlockRo = await SELF.fetch("https://example.com/_api/notes/secret1", {
			method: "PUT",
			headers: { "Content-Type": "application/json", Cookie: noteCookie },
			body: JSON.stringify({ content: "updated", isReadonly: false, force: true }),
		});
		expect(unlockRo.status).toBe(200);
	});
});

describe("Hidden admin console & dynamic security settings", () => {
	it("requires login on hidden path and supports note management + emergency passcode mode", async () => {
		// Unauthenticated API access fails
		const unauth = await SELF.fetch(`https://example.com${ADMIN_PATH}/api/overview`);
		expect(unauth.status).toBe(401);

		// Login page renders on hidden path
		const loginPage = await SELF.fetch(`https://example.com${ADMIN_PATH}`);
		expect(loginPage.status).toBe(200);
		expect(await loginPage.text()).toContain("后台管理");

		// Wrong password rejected
		const badLogin = await SELF.fetch(`https://example.com${ADMIN_PATH}/login`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ password: "wrong" }),
		});
		expect(badLogin.status).toBe(401);

		// Valid login gets admin session cookie and dashboard HTML with valid inline JS
		const adminCookie = await loginAdmin();

		const dashRes = await SELF.fetch(`https://example.com${ADMIN_PATH}`, {
			headers: { Cookie: adminCookie },
		});
		expect(dashRes.status).toBe(200);
		const dashHtml = await dashRes.text();
		const dashScript = /<script>([\s\S]*?)<\/script>/.exec(dashHtml);
		expect(dashScript).not.toBeNull();
		expect(() => new Function(dashScript![1])).not.toThrow();

		// Create a note and inspect it in admin overview
		await SELF.fetch("https://example.com/admcheck", {
			method: "PUT",
			body: "hello from vm",
		});

		const overviewRes = await SELF.fetch(`https://example.com${ADMIN_PATH}/api/overview`, {
			headers: { Cookie: adminCookie },
		});
		expect(overviewRes.status).toBe(200);
		const overview = (await overviewRes.json()) as {
			notes: Array<{ slug: string }>;
			stats: { totalNotes: number };
		};
		expect(overview.stats.totalNotes).toBeGreaterThanOrEqual(1);
		expect(overview.notes.some((n) => n.slug === "admcheck")).toBe(true);

		// Admin deletes the note
		const delRes = await SELF.fetch(`https://example.com${ADMIN_PATH}/api/notes/admcheck`, {
			method: "DELETE",
			headers: { Cookie: adminCookie },
		});
		expect(delRes.status).toBe(200);

		// Admin switches site to emergency passcode mode and lowers maxNoteBytes
		const settingsRes = await SELF.fetch(`https://example.com${ADMIN_PATH}/api/settings`, {
			method: "PUT",
			headers: { "Content-Type": "application/json", Cookie: adminCookie },
			body: JSON.stringify({
				accessMode: "passcode",
				newSitePasscode: "team2026",
				maxNoteBytes: 2048,
			}),
		});
		expect(settingsRes.status).toBe(200);

		// Unauthenticated write is now rejected with 403
		const blockedWrite = await SELF.fetch("https://example.com/guarded", {
			method: "PUT",
			body: "should fail",
		});
		expect(blockedWrite.status).toBe(403);

		// Oversized write rejected with 413 even with passcode
		const tooLarge = await SELF.fetch("https://example.com/guarded", {
			method: "PUT",
			headers: { "X-Site-Passcode": "team2026" },
			body: "x".repeat(3000),
		});
		expect(tooLarge.status).toBe(413);

		// Write with valid site passcode succeeds
		const okWrite = await SELF.fetch("https://example.com/guarded", {
			method: "PUT",
			headers: { "X-Site-Passcode": "team2026" },
			body: "allowed snippet",
		});
		expect(okWrite.status).toBe(200);
	});
});
