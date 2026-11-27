import { escapeHtml } from "../lib/crypto.ts";

export function renderAdminLoginPage(
	adminPath: string,
	siteTitle: string,
	errorMessage?: string,
): string {
	const titleEsc = escapeHtml(siteTitle);
	const actionEsc = escapeHtml(`${adminPath}/login`);
	const errEsc = errorMessage ? escapeHtml(errorMessage) : "";

	return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="robots" content="noindex,nofollow,noarchive" />
<title>Console · ${titleEsc}</title>
<link rel="icon" type="image/png" href="/favicon.png" />
<link rel="apple-touch-icon" href="/logo.png" />
<style>
:root{--bg:#f4f6f3;--card:#ffffff;--border:#dfe5da;--text:#181e17;--muted:#667364;--accent:#2b8a3e;--danger:#dc2626}
@media (prefers-color-scheme:dark){
	:root{--bg:#111512;--card:#1a1e1b;--border:#2b352d;--text:#eef2ed;--muted:#98a599;--accent:#2f9e44;--danger:#f87171}
}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;background:var(--bg);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC",sans-serif}
.card{width:100%;max-width:340px;background:var(--card);border:1px solid var(--border);border-radius:10px;padding:24px;box-shadow:0 8px 24px rgba(0,0,0,.08)}
.head{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.head img{width:40px;height:40px;object-fit:contain;flex-shrink:0}
h1{margin:0;font-size:17px}
p{margin:0 0 18px;font-size:13px;color:var(--muted)}
label{display:block;font-size:12px;color:var(--muted);margin-bottom:5px}
input{width:100%;height:36px;padding:0 10px;border:1px solid var(--border);border-radius:6px;background:var(--bg);color:var(--text);font-size:14px}
button{margin-top:14px;width:100%;height:36px;border:0;border-radius:6px;background:var(--accent);color:#fff;font-size:14px;font-weight:600;cursor:pointer}
.err{margin-top:10px;font-size:12px;color:var(--danger);min-height:16px}
</style>
</head>
<body>
<form class="card" method="POST" action="${actionEsc}">
	<div class="head">
		<img src="/logo.png" alt="" width="40" height="40" />
		<h1>${titleEsc} 后台管理</h1>
	</div>
	<p>请输入管理员密码继续。</p>
	<label for="pwd">管理员密码</label>
	<input id="pwd" name="password" type="password" autocomplete="current-password" autofocus required />
	<button type="submit">登录</button>
	<div class="err">${errEsc}</div>
</form>
</body>
</html>`;
}

export function renderAdminDashboardPage(adminPath: string, siteTitle: string): string {
	const titleEsc = escapeHtml(siteTitle);
	const bootstrap = JSON.stringify({ adminPath, siteTitle }).replace(/</g, "\\u003c");

	return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="robots" content="noindex,nofollow,noarchive" />
<title>Admin · ${titleEsc}</title>
<link rel="icon" type="image/png" href="/favicon.png" />
<link rel="apple-touch-icon" href="/logo.png" />
<style>
:root{
	--bg:#f4f6f3;--card:#ffffff;--surface-2:#edf2ea;--border:#dce3d7;
	--text:#181e17;--muted:#667364;--accent:#2b8a3e;--accent-btn:#2b8a3e;--accent-soft:#e6f5e9;
	--danger:#dc2626;--danger-soft:#fee2e2;--ok:#2b8a3e;--warn:#b45309;
	--font-mono:"SFMono-Regular",Consolas,Menlo,monospace;
}
@media (prefers-color-scheme:dark){
	:root{
		--bg:#111512;--card:#1a1e1b;--surface-2:#232a24;--border:#2c362e;
		--text:#eef2ed;--muted:#98a599;--accent:#51cf66;--accent-btn:#2f9e44;--accent-soft:#193520;
		--danger:#f87171;--danger-soft:#451a1a;--ok:#51cf66;--warn:#fbbf24;
	}
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC",sans-serif;font-size:14px}
.wrap{max-width:1080px;margin:0 auto;padding:20px 16px 48px}
header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:20px}
.brand-head{display:flex;align-items:center;gap:10px}
.brand-head img{width:30px;height:30px;object-fit:contain;flex-shrink:0}
header h1{margin:0;font-size:19px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:20px}
.stat{background:var(--card);border:1px solid var(--border);border-radius:10px;padding:14px 16px}
.stat .k{font-size:12px;color:var(--muted)}
.stat .v{font-size:22px;font-weight:700;margin-top:4px}
.panel{background:var(--card);border:1px solid var(--border);border-radius:10px;padding:18px;margin-bottom:18px}
.panel-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px}
.panel-head h2{margin:0;font-size:16px}
.row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.btn{
	height:32px;padding:0 12px;border-radius:6px;border:1px solid var(--border);
	background:var(--card);color:var(--text);font-size:13px;cursor:pointer;
}
.btn:hover{background:var(--surface-2)}
.btn.primary{background:var(--accent-btn);border-color:var(--accent-btn);color:#fff}
.btn.danger{color:var(--danger);border-color:var(--danger)}
.btn.danger:hover{background:var(--danger-soft)}
input[type="text"],input[type="number"],input[type="password"],select{
	height:34px;padding:0 10px;border:1px solid var(--border);border-radius:6px;
	background:var(--bg);color:var(--text);font-size:13px;
}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{text-align:left;padding:9px 8px;border-bottom:1px solid var(--border);vertical-align:top}
th{color:var(--muted);font-weight:600;font-size:12px}
.slug-link{font-family:var(--font-mono);font-weight:600;color:var(--accent);text-decoration:none}
.slug-link:hover{text-decoration:underline}
.preview{color:var(--muted);max-width:340px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:var(--font-mono);font-size:12px}
.tag{display:inline-block;padding:1px 6px;border-radius:4px;font-size:11px;background:var(--surface-2);color:var(--muted);margin-right:4px}
.tag.lock{background:var(--accent-soft);color:var(--accent)}
.tag.ro{color:var(--warn)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
.field label{display:block;font-size:12px;color:var(--muted);margin-bottom:5px}
.field input,.field select{width:100%}
.hint{font-size:11px;color:var(--muted);margin-top:4px}
.modal{position:fixed;inset:0;background:rgba(0,0,0,.45);display:none;align-items:center;justify-content:center;padding:16px;z-index:50}
.modal.show{display:flex}
.modal-card{width:100%;max-width:680px;max-height:85vh;display:flex;flex-direction:column;background:var(--card);border:1px solid var(--border);border-radius:10px;padding:18px}
.modal-card pre{flex:1;overflow:auto;background:var(--bg);border:1px solid var(--border);border-radius:6px;padding:12px;font-family:var(--font-mono);font-size:12px;white-space:pre-wrap;word-break:break-word}
.toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:var(--text);color:var(--bg);padding:8px 14px;border-radius:6px;font-size:12px;opacity:0;pointer-events:none;transition:opacity .18s;z-index:60}
.toast.show{opacity:1}
</style>
</head>
<body>
<div class="wrap">
	<header>
		<div class="brand-head">
			<img src="/logo.png" alt="" width="30" height="30" />
			<h1 id="pageHeading">${titleEsc} · 后台管理</h1>
		</div>
		<div class="row">
			<a class="btn" href="/" target="_blank" rel="noreferrer" style="display:inline-flex;align-items:center;text-decoration:none">新建笔记</a>
			<button class="btn" id="refreshBtn" type="button">刷新</button>
			<button class="btn danger" id="logoutBtn" type="button">退出登录</button>
		</div>
	</header>

	<section class="stats">
		<div class="stat"><div class="k">笔记总数</div><div class="v" id="statTotal">-</div></div>
		<div class="stat"><div class="k">占用空间</div><div class="v" id="statBytes">-</div></div>
		<div class="stat"><div class="k">待清理过期</div><div class="v" id="statExpired">-</div></div>
		<div class="stat"><div class="k">当前模式</div><div class="v" id="statMode" style="font-size:17px">-</div></div>
	</section>

	<section class="panel">
		<div class="panel-head">
			<h2>笔记管理</h2>
			<div class="row">
				<input id="searchInput" type="text" placeholder="搜索路径或内容…" style="width:200px" />
				<button class="btn" id="searchBtn" type="button">搜索</button>
				<button class="btn" id="purgeExpiredBtn" type="button">清理过期</button>
				<button class="btn danger" id="purgeAllBtn" type="button">清空全部</button>
			</div>
		</div>
		<div style="overflow-x:auto">
			<table>
				<thead>
					<tr>
						<th>路径</th>
						<th>内容预览</th>
						<th>大小</th>
						<th>属性 / 有效期</th>
						<th>更新时间</th>
						<th>操作</th>
					</tr>
				</thead>
				<tbody id="notesTbody">
					<tr><td colspan="6" style="color:var(--muted)">加载中…</td></tr>
				</tbody>
			</table>
		</div>
	</section>

	<section class="panel">
		<div class="panel-head">
			<h2>全局配置（保存后立即生效）</h2>
		</div>
		<form id="settingsForm">
			<div class="grid">
				<div class="field">
					<label for="fSiteTitle">站点标题</label>
					<input id="fSiteTitle" type="text" maxlength="40" />
				</div>
				<div class="field">
					<label for="fDefaultTtl">新笔记默认过期时间</label>
					<select id="fDefaultTtl">
						<option value="600">10 分钟</option>
						<option value="3600">1 小时</option>
						<option value="86400">24 小时（推荐）</option>
						<option value="604800">7 天</option>
						<option value="0">永不过期</option>
					</select>
				</div>
				<div class="field">
					<label for="fMaxKb">单篇大小上限 (KB)</label>
					<input id="fMaxKb" type="number" min="1" max="1024" />
				</div>
				<div class="field">
					<label for="fSlugLen">随机短链长度 (3-12)</label>
					<input id="fSlugLen" type="number" min="3" max="12" />
					<div class="hint">推荐 4 位，便于在内网虚拟机手敲</div>
				</div>
				<div class="field">
					<label for="fRateLimit">每 IP 每分钟写入上限</label>
					<input id="fRateLimit" type="number" min="1" max="1000" />
				</div>
				<div class="field">
					<label for="fAccessMode">站点访问模式</label>
					<select id="fAccessMode">
						<option value="open">开放读写（默认）</option>
						<option value="passcode">需全局写入口令（防公网滥用）</option>
						<option value="readonly">全局只读（紧急拉闸）</option>
					</select>
				</div>
				<div class="field">
					<label for="fSitePasscode">设置/修改全局写入口令</label>
					<input id="fSitePasscode" type="password" placeholder="留空则保持不变" autocomplete="new-password" />
					<div class="hint" id="passcodeStatusHint">当前未设置口令</div>
				</div>
				<div class="field">
					<label for="fReserved">保留/禁止路径（逗号分隔）</label>
					<input id="fReserved" type="text" placeholder="admin,manage,api" />
				</div>
			</div>
			<div class="row" style="margin-top:16px;justify-content:flex-end">
				<button class="btn" id="clearPasscodeBtn" type="button">清除写入口令</button>
				<button class="btn primary" type="submit">保存配置</button>
			</div>
		</form>
	</section>
</div>

<div class="modal" id="previewModal">
	<div class="modal-card">
		<div class="panel-head" style="margin-bottom:8px">
			<h2 id="previewTitle">笔记内容</h2>
			<button class="btn" id="previewCloseBtn" type="button">关闭</button>
		</div>
		<pre id="previewContent"></pre>
	</div>
</div>

<div class="toast" id="toast"></div>

<script>
(() => {
	const CFG = ${bootstrap};
	const API = CFG.adminPath + "/api";
	const $ = (id) => document.getElementById(id);

	function toast(msg) {
		const el = $("toast");
		el.textContent = msg;
		el.classList.add("show");
		clearTimeout(toast._t);
		toast._t = setTimeout(() => el.classList.remove("show"), 2200);
	}

	function fmtBytes(n) {
		if (n < 1024) return n + " B";
		if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
		return (n / (1024 * 1024)).toFixed(2) + " MB";
	}

	function fmtTime(ts) {
		try {
			return new Date(ts).toLocaleString();
		} catch {
			return String(ts);
		}
	}

	function fmtExp(ts) {
		if (!ts) return "永不过期";
		const diff = ts - Date.now();
		if (diff <= 0) return "已过期";
		const mins = Math.ceil(diff / 60000);
		if (mins < 60) return mins + "m 后过期";
		const hrs = Math.ceil(diff / 3600000);
		if (hrs < 48) return hrs + "h 后过期";
		return Math.ceil(diff / 86400000) + "d 后过期";
	}

	function modeLabel(m) {
		if (m === "passcode") return "口令写入";
		if (m === "readonly") return "全局只读";
		return "开放读写";
	}

	async function apiFetch(path, opts) {
		const res = await fetch(API + path, { credentials: "same-origin", ...opts });
		if (res.status === 401) {
			window.location.reload();
			throw new Error("Unauthorized");
		}
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.error || "请求失败");
		return data;
	}

	async function loadOverview() {
		const q = $("searchInput").value.trim();
		const qs = q ? "?q=" + encodeURIComponent(q) : "";
		try {
			const data = await apiFetch("/overview" + qs);
			$("statTotal").textContent = String(data.stats.totalNotes);
			$("statBytes").textContent = fmtBytes(data.stats.totalBytes);
			$("statExpired").textContent = String(data.stats.expiredCount);
			$("statMode").textContent = modeLabel(data.settings.accessMode);

			fillSettings(data.settings);
			renderNotes(data.notes);
		} catch (err) {
			toast(err.message || "加载失败");
		}
	}

	function fillSettings(s) {
		$("pageHeading").textContent = s.siteTitle + " · 后台管理";
		$("fSiteTitle").value = s.siteTitle;
		$("fDefaultTtl").value = String(s.defaultTtlSeconds);
		$("fMaxKb").value = String(Math.round(s.maxNoteBytes / 1024));
		$("fSlugLen").value = String(s.slugLength);
		$("fRateLimit").value = String(s.writeRateLimitPerMin);
		$("fAccessMode").value = s.accessMode;
		$("fSitePasscode").value = "";
		$("passcodeStatusHint").textContent = s.hasSitePasscode ? "当前已设置全局写入口令" : "当前未设置口令";
		$("fReserved").value = (s.reservedSlugs || []).join(", ");
	}

	function renderNotes(notes) {
		const tbody = $("notesTbody");
		tbody.innerHTML = "";
		if (!notes.length) {
			const tr = document.createElement("tr");
			const td = document.createElement("td");
			td.colSpan = 6;
			td.style.color = "var(--muted)";
			td.textContent = "暂无笔记";
			tr.appendChild(td);
			tbody.appendChild(tr);
			return;
		}
		for (const n of notes) {
			const tr = document.createElement("tr");

			const tdSlug = document.createElement("td");
			const a = document.createElement("a");
			a.className = "slug-link";
			a.href = "/" + encodeURIComponent(n.slug);
			a.target = "_blank";
			a.rel = "noreferrer";
			a.textContent = "/" + n.slug;
			tdSlug.appendChild(a);

			const tdPrev = document.createElement("td");
			const divPrev = document.createElement("div");
			divPrev.className = "preview";
			divPrev.textContent = n.preview.replace(/\\s+/g, " ");
			tdPrev.appendChild(divPrev);

			const tdSize = document.createElement("td");
			tdSize.textContent = fmtBytes(n.contentBytes);

			const tdMeta = document.createElement("td");
			if (n.hasPassword) {
				const t = document.createElement("span");
				t.className = "tag lock";
				t.textContent = "密码";
				tdMeta.appendChild(t);
			}
			if (n.isReadonly) {
				const t = document.createElement("span");
				t.className = "tag ro";
				t.textContent = "只读";
				tdMeta.appendChild(t);
			}
			const tExp = document.createElement("span");
			tExp.className = "tag";
			tExp.textContent = fmtExp(n.expiresAt);
			tdMeta.appendChild(tExp);

			const tdTime = document.createElement("td");
			tdTime.style.color = "var(--muted)";
			tdTime.style.fontSize = "12px";
			tdTime.textContent = fmtTime(n.updatedAt);

			const tdAct = document.createElement("td");
			const viewBtn = document.createElement("button");
			viewBtn.type = "button";
			viewBtn.className = "btn";
			viewBtn.style.marginRight = "6px";
			viewBtn.textContent = "查看";
			viewBtn.addEventListener("click", () => viewNote(n.slug));

			const delBtn = document.createElement("button");
			delBtn.type = "button";
			delBtn.className = "btn danger";
			delBtn.textContent = "删除";
			delBtn.addEventListener("click", () => deleteNote(n.slug));

			tdAct.appendChild(viewBtn);
			tdAct.appendChild(delBtn);

			tr.append(tdSlug, tdPrev, tdSize, tdMeta, tdTime, tdAct);
			tbody.appendChild(tr);
		}
	}

	async function viewNote(slug) {
		try {
			const data = await apiFetch("/notes/" + encodeURIComponent(slug));
			$("previewTitle").textContent = "/" + slug + "（v" + data.version + " · " + fmtBytes(data.contentBytes) + "）";
			$("previewContent").textContent = data.content;
			$("previewModal").classList.add("show");
		} catch (err) {
			toast(err.message);
		}
	}

	async function deleteNote(slug) {
		if (!confirm("确定删除笔记 /" + slug + " ？")) return;
		try {
			await apiFetch("/notes/" + encodeURIComponent(slug), { method: "DELETE" });
			toast("已删除 /" + slug);
			loadOverview();
		} catch (err) {
			toast(err.message);
		}
	}

	$("refreshBtn").addEventListener("click", loadOverview);
	$("searchBtn").addEventListener("click", loadOverview);
	$("searchInput").addEventListener("keydown", (e) => {
		if (e.key === "Enter") loadOverview();
	});

	$("purgeExpiredBtn").addEventListener("click", async () => {
		try {
			const data = await apiFetch("/notes/purge-expired", { method: "POST" });
			toast("已清理 " + data.deleted + " 篇过期笔记");
			loadOverview();
		} catch (err) {
			toast(err.message);
		}
	});

	$("purgeAllBtn").addEventListener("click", async () => {
		const check = prompt("危险操作：将清空所有笔记！请输入 DELETE_ALL 确认：");
		if (check !== "DELETE_ALL") return;
		try {
			const data = await apiFetch("/notes/purge-all", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ confirm: "DELETE_ALL" }),
			});
			toast("已清空 " + data.deleted + " 篇笔记");
			loadOverview();
		} catch (err) {
			toast(err.message);
		}
	});

	$("clearPasscodeBtn").addEventListener("click", async () => {
		try {
			await apiFetch("/settings", {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ clearSitePasscode: true, accessMode: "open" }),
			});
			toast("已清除全局写入口令并切回开放模式");
			loadOverview();
		} catch (err) {
			toast(err.message);
		}
	});

	$("settingsForm").addEventListener("submit", async (e) => {
		e.preventDefault();
		const payload = {
			siteTitle: $("fSiteTitle").value.trim(),
			defaultTtlSeconds: Number($("fDefaultTtl").value),
			maxNoteBytes: Math.max(1, Number($("fMaxKb").value)) * 1024,
			slugLength: Number($("fSlugLen").value),
			writeRateLimitPerMin: Number($("fRateLimit").value),
			accessMode: $("fAccessMode").value,
			reservedSlugs: $("fReserved").value.split(",").map((s) => s.trim()).filter(Boolean),
		};
		const newPwd = $("fSitePasscode").value.trim();
		if (newPwd) payload.newSitePasscode = newPwd;
		try {
			await apiFetch("/settings", {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});
			toast("配置已保存并立即生效");
			loadOverview();
		} catch (err) {
			toast(err.message);
		}
	});

	$("logoutBtn").addEventListener("click", async () => {
		await fetch(CFG.adminPath + "/logout", { method: "POST", credentials: "same-origin" });
		window.location.reload();
	});

	$("previewCloseBtn").addEventListener("click", () => $("previewModal").classList.remove("show"));
	$("previewModal").addEventListener("click", (e) => {
		if (e.target === $("previewModal")) $("previewModal").classList.remove("show");
	});

	loadOverview();
})();
</script>
</body>
</html>`;
}
