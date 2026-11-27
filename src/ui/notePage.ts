import { escapeHtml } from "../lib/crypto.ts";
import type { AccessMode } from "../lib/settings.ts";

export interface NotePageProps {
	siteTitle: string;
	slug: string;
	origin: string;
	defaultTtlSeconds: number;
	maxNoteBytes: number;
	accessMode: AccessMode;
}

export function renderNotePage(props: NotePageProps): string {
	const title = escapeHtml(`${props.slug} · ${props.siteTitle}`);
	const siteTitle = escapeHtml(props.siteTitle);
	const slugEsc = escapeHtml(props.slug);
	const bootstrap = JSON.stringify({
		siteTitle: props.siteTitle,
		slug: props.slug,
		origin: props.origin,
		defaultTtlSeconds: props.defaultTtlSeconds,
		maxNoteBytes: props.maxNoteBytes,
		accessMode: props.accessMode,
	}).replace(/</g, "\\u003c");

	return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
<meta name="robots" content="noindex,nofollow,noarchive" />
<title>${title}</title>
<link rel="icon" type="image/png" href="/favicon.png" />
<link rel="apple-touch-icon" href="/logo.png" />
<style>
:root{
	--bg:#f7f8f5;--surface:#ffffff;--surface-2:#eff2ec;--border:#dfe5da;
	--text:#1b2019;--muted:#687364;--accent:#2b8a3e;--accent-btn:#2b8a3e;--accent-soft:#e6f5e9;
	--danger:#dc2626;--danger-soft:#fee2e2;--warn:#b45309;--warn-soft:#fef3c7;
	--ok:#2b8a3e;--shadow:0 8px 24px rgba(0,0,0,.08);
	--font-sans:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif;
	--font-mono:"SFMono-Regular",Consolas,"Liberation Mono",Menlo,"Courier New",monospace;
}
[data-theme="dark"]{
	--bg:#121513;--surface:#1a1e1b;--surface-2:#232924;--border:#2d362f;
	--text:#edf2ed;--muted:#96a397;--accent:#51cf66;--accent-btn:#2f9e44;--accent-soft:#193520;
	--danger:#f87171;--danger-soft:#451a1a;--warn:#fbbf24;--warn-soft:#452c0c;
	--ok:#51cf66;--shadow:0 8px 28px rgba(0,0,0,.38);
}
*{box-sizing:border-box}
html,body{height:100%;height:100dvh;margin:0;background:var(--bg);color:var(--text);font-family:var(--font-sans);-webkit-font-smoothing:antialiased}
body{display:flex;flex-direction:column;overflow:hidden}
header{
	display:flex;align-items:center;justify-content:space-between;gap:8px;
	padding:6px 12px;background:var(--surface);border-bottom:1px solid var(--border);
	flex-wrap:wrap;min-height:46px;z-index:10;
}
.group{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.brand{
	display:inline-flex;align-items:center;gap:6px;flex-shrink:0;
	font-weight:700;font-size:14px;letter-spacing:-.01em;color:var(--text);
	text-decoration:none;padding:2px 4px 2px 0;
}
.brand-logo{
	width:24px;height:24px;object-fit:contain;display:block;flex-shrink:0;
	transition:transform .16s ease;
}
.brand:hover .brand-logo{transform:scale(1.08) rotate(-4deg)}
.lock-head{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.lock-head img{width:40px;height:40px;object-fit:contain;flex-shrink:0}
.lock-head h2{margin:0}
.slug-box{
	display:inline-flex;align-items:center;background:var(--surface-2);
	border:1px solid var(--border);border-radius:6px;padding:0 6px;height:28px;
}
.slug-box span{color:var(--muted);font-family:var(--font-mono);font-size:13px;user-select:none}
.slug-box input{
	border:0;background:transparent;color:var(--text);font-family:var(--font-mono);
	font-size:13px;font-weight:600;width:88px;outline:none;padding:0 2px;
}
.btn,select{
	height:28px;padding:0 9px;border-radius:6px;border:1px solid var(--border);
	background:var(--surface);color:var(--text);font-size:12px;font-family:var(--font-sans);
	cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;
	transition:background .12s,border-color .12s;text-decoration:none;
}
.btn:hover,select:hover{background:var(--surface-2)}
.btn.primary{background:var(--accent-btn);color:#fff;border-color:var(--accent-btn)}
.btn.primary:hover{filter:brightness(1.06)}
.btn.active{background:var(--accent-soft);color:var(--accent);border-color:var(--accent)}
.btn.danger{color:var(--danger)}
.btn.danger.confirming{background:var(--danger);color:#fff;border-color:var(--danger)}
.btn:disabled{opacity:.5;cursor:not-allowed}
.status{font-size:12px;color:var(--muted);padding:0 4px;display:inline-flex;align-items:center;gap:5px}
.dot{width:7px;height:7px;border-radius:50%;background:var(--muted);display:inline-block}
.dot.ok{background:var(--ok)}.dot.saving{background:var(--accent)}.dot.warn{background:var(--warn)}.dot.err{background:var(--danger)}
.banner{
	display:none;align-items:center;justify-content:space-between;gap:10px;
	padding:8px 14px;font-size:13px;border-bottom:1px solid var(--border);flex-wrap:wrap;
}
.banner.show{display:flex}
.banner.warn{background:var(--warn-soft);color:var(--warn)}
.banner.danger{background:var(--danger-soft);color:var(--danger)}
main{position:relative;flex:1;display:flex;min-height:0}
#editor{
	width:100%;height:100%;border:0;outline:none;resize:none;
	padding:18px 22px;background:var(--bg);color:var(--text);
	font-size:15px;line-height:1.65;font-family:var(--font-sans);tab-size:2;
}
#editor.mono{font-family:var(--font-mono);font-size:14px;line-height:1.55}
footer{
	display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;
	padding:4px 12px;font-size:11px;color:var(--muted);
	background:var(--surface);border-top:1px solid var(--border);
}
.overlay{
	position:absolute;inset:0;background:var(--bg);display:none;
	align-items:center;justify-content:center;padding:20px;z-index:20;
}
.overlay.show{display:flex}
.card{
	width:100%;max-width:380px;background:var(--surface);border:1px solid var(--border);
	border-radius:10px;padding:20px;box-shadow:var(--shadow);
}
.card h2{margin:0 0 8px;font-size:16px}
.card p{margin:0 0 14px;font-size:13px;color:var(--muted);line-height:1.5}
.field{margin-bottom:12px}
.field label{display:block;font-size:12px;color:var(--muted);margin-bottom:4px}
.field input[type="password"],.field input[type="text"]{
	width:100%;height:34px;padding:0 10px;border-radius:6px;
	border:1px solid var(--border);background:var(--bg);color:var(--text);font-size:13px;
}
.check{display:flex;align-items:center;gap:8px;font-size:13px;margin:10px 0;cursor:pointer}
.row-end{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}
.modal-backdrop{
	position:fixed;inset:0;background:rgba(0,0,0,.38);display:none;
	align-items:center;justify-content:center;padding:16px;z-index:50;
}
.modal-backdrop.show{display:flex}
.code-box{
	background:var(--bg);border:1px solid var(--border);border-radius:6px;
	padding:8px 10px;font-family:var(--font-mono);font-size:12px;
	word-break:break-all;margin:6px 0 10px;user-select:all;
}
.toast{
	position:fixed;bottom:38px;left:50%;transform:translateX(-50%);
	background:var(--text);color:var(--bg);padding:7px 14px;border-radius:6px;
	font-size:12px;opacity:0;pointer-events:none;transition:opacity .18s;z-index:60;
}
.toast.show{opacity:1}
@media (max-width:768px){
	header{display:contents}
	.nav-group{
		order:1;width:100%;flex-wrap:nowrap;gap:6px;
		padding:8px 12px;background:var(--surface);border-bottom:1px solid var(--border);
		z-index:10;
	}
	.nav-group .slug-box{flex:1;min-width:0;max-width:150px}
	.nav-group .slug-box input{width:100%;min-width:0}
	.nav-group .status{margin-left:auto;white-space:nowrap;flex-shrink:0}
	.banner{order:2}
	main{order:3}
	footer{
		order:4;padding:4px 12px;
		background:var(--bg);border-top:1px solid var(--border);
	}
	.actions-group{
		order:5;width:100%;
		display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;
		padding:8px 10px calc(8px + env(safe-area-inset-bottom));
		background:var(--surface);border-top:1px solid var(--border);
		box-shadow:0 -2px 10px rgba(0,0,0,.04);z-index:10;
	}
	.actions-group .btn,.actions-group select{
		width:100%;height:34px;padding:0 6px;font-size:13px;
		text-align:center;text-align-last:center;
	}
	#editor{padding:12px 14px;font-size:16px}
	.toast{bottom:118px}
	.hide-sm{display:none}
}
</style>
</head>
<body>
<header>
	<div class="group nav-group">
		<a class="brand" href="/" title="新建随机笔记"><img class="brand-logo" src="/logo.png" alt="" width="24" height="24" /><span>${siteTitle}</span></a>
		<form class="slug-box" id="slugForm" title="输入自定义路径并回车跳转">
			<span>/</span>
			<input id="slugInput" type="text" value="${slugEsc}" maxlength="64" autocomplete="off" spellcheck="false" aria-label="笔记路径" />
		</form>
		<a class="btn" href="/" title="生成新的短链接">新建</a>
		<span class="status" id="statusEl"><span class="dot" id="statusDot"></span><span id="statusText">加载中…</span></span>
	</div>
	<div class="group actions-group">
		<button class="btn primary" id="copyBtn" type="button" title="复制全部文本">复制</button>
		<button class="btn" id="selectBtn" type="button" title="全选文本">全选</button>
		<select id="ttlSelect" title="自动销毁时间">
			<option value="600">10 分钟</option>
			<option value="3600">1 小时</option>
			<option value="86400">24 小时</option>
			<option value="604800">7 天</option>
			<option value="0">永不过期</option>
		</select>
		<button class="btn danger" id="burnBtn" type="button" title="清空并立即从服务器销毁">销毁</button>
		<button class="btn" id="monoBtn" type="button" title="切换等宽代码字体">等宽</button>
		<button class="btn" id="protectBtn" type="button" title="设置单篇密码或只读">保护</button>
		<button class="btn" id="cliBtn" type="button" title="查看 curl / 终端读写命令">CLI</button>
		<button class="btn" id="themeBtn" type="button" title="切换亮色/暗色">主题</button>
	</div>
</header>

<div class="banner warn" id="conflictBanner">
	<span>此笔记已被其他设备修改（版本冲突），当前编辑未覆盖远端内容。</span>
	<div class="group">
		<button class="btn" id="reloadLatestBtn" type="button">加载最新内容</button>
		<button class="btn danger" id="forceSaveBtn" type="button">强制覆盖保存</button>
	</div>
</div>

<div class="banner warn" id="modeBanner">
	<span id="modeBannerText"></span>
	<div class="group" id="modeBannerActions"></div>
</div>

<main>
	<textarea id="editor" placeholder="在此输入或粘贴文本，自动保存。传完内网后可点「销毁」立即抹除…" spellcheck="false" autofocus></textarea>

	<div class="overlay" id="lockOverlay">
		<form class="card" id="unlockForm">
			<div class="lock-head">
				<img src="/logo.png" alt="" width="40" height="40" />
				<h2>此笔记受密码保护</h2>
			</div>
			<p>路径 <code>/${slugEsc}</code> 需要访问密码才能查看或编辑。</p>
			<div class="field">
				<label for="unlockInput">访问密码</label>
				<input id="unlockInput" type="password" autocomplete="off" required />
			</div>
			<div id="unlockErr" style="color:var(--danger);font-size:12px;min-height:16px"></div>
			<div class="row-end">
				<button class="btn primary" type="submit">解锁</button>
			</div>
		</form>
	</div>
</main>

<footer>
	<div class="group">
		<span id="metaBytes">0 B</span>
		<span class="hide-sm">·</span>
		<span id="metaExpires" class="hide-sm">未保存</span>
		<span id="metaFlags"></span>
	</div>
	<div class="group">
		<span class="hide-sm">Ctrl/Cmd+S 立即保存 · 清空即自动删除</span>
	</div>
</footer>

<div class="modal-backdrop" id="protectModal">
	<div class="card">
		<h2>单篇笔记保护</h2>
		<p>仅作用于当前路径 <code>/${slugEsc}</code>。留空密码则保持原设置。</p>
		<div class="field">
			<label for="notePwdInput">设置/修改访问密码（可选）</label>
			<input id="notePwdInput" type="password" placeholder="输入新密码…" autocomplete="new-password" />
		</div>
		<label class="check" id="clearPwdRow" style="display:none">
			<input type="checkbox" id="clearPwdCheck" />
			<span>移除当前访问密码</span>
		</label>
		<label class="check">
			<input type="checkbox" id="readonlyCheck" />
			<span>只读锁定（防止意外修改）</span>
		</label>
		<div class="row-end">
			<button class="btn" id="protectCancelBtn" type="button">取消</button>
			<button class="btn primary" id="protectSaveBtn" type="button">应用并保存</button>
		</div>
	</div>
</div>

<div class="modal-backdrop" id="cliModal">
	<div class="card" style="max-width:500px">
		<h2>终端 / 内网虚拟机命令行用法</h2>
		<p>无需浏览器剪贴板，直接在 Linux / macOS / Windows 终端拉取或回传文本：</p>
		<label style="font-size:12px;color:var(--muted)">读取纯文本 (curl)</label>
		<div class="code-box" id="cliReadCmd"></div>
		<label style="font-size:12px;color:var(--muted)">写入文本 / 回传文件 (curl)</label>
		<div class="code-box" id="cliWriteCmd"></div>
		<label style="font-size:12px;color:var(--muted)">Windows PowerShell 读取</label>
		<div class="code-box" id="cliPsCmd"></div>
		<label style="font-size:12px;color:var(--muted)">立即销毁 (curl)</label>
		<div class="code-box" id="cliDelCmd"></div>
		<div class="row-end">
			<button class="btn primary" id="cliCloseBtn" type="button">关闭</button>
		</div>
	</div>
</div>

<div class="modal-backdrop" id="siteAuthModal">
	<form class="card" id="siteAuthForm">
		<h2>需要全局写入口令</h2>
		<p>站点当前处于口令写入保护模式，请输入口令以保存修改。</p>
		<div class="field">
			<label for="siteAuthInput">全局写入口令</label>
			<input id="siteAuthInput" type="password" autocomplete="off" required />
		</div>
		<div id="siteAuthErr" style="color:var(--danger);font-size:12px;min-height:16px"></div>
		<div class="row-end">
			<button class="btn" id="siteAuthCancelBtn" type="button">取消</button>
			<button class="btn primary" type="submit">验证</button>
		</div>
	</form>
</div>

<div class="toast" id="toast"></div>

<script>
(() => {
	const CFG = ${bootstrap};
	const $ = (id) => document.getElementById(id);

	const editor = $("editor");
	const statusDot = $("statusDot");
	const statusText = $("statusText");
	const ttlSelect = $("ttlSelect");
	const copyBtn = $("copyBtn");
	const selectBtn = $("selectBtn");
	const monoBtn = $("monoBtn");
	const protectBtn = $("protectBtn");
	const cliBtn = $("cliBtn");
	const burnBtn = $("burnBtn");
	const themeBtn = $("themeBtn");
	const slugForm = $("slugForm");
	const slugInput = $("slugInput");
	const conflictBanner = $("conflictBanner");
	const modeBanner = $("modeBanner");
	const modeBannerText = $("modeBannerText");
	const modeBannerActions = $("modeBannerActions");
	const lockOverlay = $("lockOverlay");
	const unlockForm = $("unlockForm");
	const unlockInput = $("unlockInput");
	const unlockErr = $("unlockErr");
	const metaBytes = $("metaBytes");
	const metaExpires = $("metaExpires");
	const metaFlags = $("metaFlags");
	const protectModal = $("protectModal");
	const notePwdInput = $("notePwdInput");
	const clearPwdRow = $("clearPwdRow");
	const clearPwdCheck = $("clearPwdCheck");
	const readonlyCheck = $("readonlyCheck");
	const cliModal = $("cliModal");
	const siteAuthModal = $("siteAuthModal");
	const siteAuthForm = $("siteAuthForm");
	const siteAuthInput = $("siteAuthInput");
	const siteAuthErr = $("siteAuthErr");
	const toastEl = $("toast");

	const state = {
		version: 0,
		exists: false,
		hasPassword: false,
		isReadonly: false,
		expiresAt: null,
		locked: false,
		dirty: false,
		saving: false,
		saveTimer: null,
		burnTimer: null,
		burnArmed: false,
		pendingForce: false,
		accessMode: CFG.accessMode,
		maxNoteBytes: CFG.maxNoteBytes,
		defaultTtlSeconds: CFG.defaultTtlSeconds,
		lastSavedContent: "",
	};

	function showToast(msg) {
		toastEl.textContent = msg;
		toastEl.classList.add("show");
		clearTimeout(showToast._t);
		showToast._t = setTimeout(() => toastEl.classList.remove("show"), 2000);
	}

	function setStatus(kind, text) {
		statusDot.className = "dot " + (kind || "");
		statusText.textContent = text;
	}

	function formatBytes(n) {
		if (n < 1024) return n + " B";
		if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
		return (n / (1024 * 1024)).toFixed(2) + " MB";
	}

	function utf8Bytes(str) {
		try {
			return new TextEncoder().encode(str).length;
		} catch {
			return str.length;
		}
	}

	function formatExpires(ts) {
		if (!state.exists) return "空白笔记";
		if (!ts) return "永不过期";
		const diff = ts - Date.now();
		if (diff <= 0) return "即将过期";
		const mins = Math.ceil(diff / 60000);
		if (mins < 60) return mins + " 分钟后销毁";
		const hours = Math.ceil(diff / 3600000);
		if (hours < 48) return hours + " 小时后销毁";
		return Math.ceil(diff / 86400000) + " 天后销毁";
	}

	function updateMeta() {
		const bytes = utf8Bytes(editor.value);
		metaBytes.textContent = formatBytes(bytes) + " / " + formatBytes(state.maxNoteBytes);
		metaExpires.textContent = formatExpires(state.expiresAt);
		const flags = [];
		if (state.hasPassword) flags.push("密码保护");
		if (state.isReadonly) flags.push("只读锁定");
		metaFlags.textContent = flags.length ? "· " + flags.join(" · ") : "";
		protectBtn.classList.toggle("active", state.hasPassword || state.isReadonly);
		editor.readOnly = state.locked || state.isReadonly || state.accessMode === "readonly";
		renderModeBanner();
	}

	function renderModeBanner() {
		modeBannerActions.innerHTML = "";
		if (state.accessMode === "readonly") {
			modeBannerText.textContent = "站点当前处于全局只读模式，仅支持查看和复制。";
			modeBanner.classList.add("show");
		} else if (state.isReadonly) {
			modeBannerText.textContent = "当前笔记已开启只读锁定，如需修改请点「保护」取消只读。";
			modeBanner.classList.add("show");
		} else {
			modeBanner.classList.remove("show");
		}
	}

	function selectClosestTtl(ttlSec) {
		const opts = Array.from(ttlSelect.options).map((o) => Number(o.value));
		if (opts.includes(ttlSec)) {
			ttlSelect.value = String(ttlSec);
			return;
		}
		ttlSelect.value = String(opts.includes(CFG.defaultTtlSeconds) ? CFG.defaultTtlSeconds : 86400);
	}

	function applyTheme(theme) {
		document.documentElement.setAttribute("data-theme", theme);
		themeBtn.textContent = theme === "dark" ? "亮色" : "暗色";
	}

	function initPreferences() {
		const savedTheme = localStorage.getItem("forgnote_theme");
		const sysDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
		applyTheme(savedTheme || (sysDark ? "dark" : "light"));

		const mono = localStorage.getItem("forgnote_mono") === "1";
		editor.classList.toggle("mono", mono);
		monoBtn.classList.toggle("active", mono);
		selectClosestTtl(CFG.defaultTtlSeconds);
	}

	async function loadNote() {
		setStatus("saving", "加载中…");
		conflictBanner.classList.remove("show");
		try {
			const res = await fetch("/_api/notes/" + encodeURIComponent(CFG.slug), {
				credentials: "same-origin",
				cache: "no-store",
			});
			const data = await res.json();
			if (res.status === 401 && data.locked) {
				state.locked = true;
				state.hasPassword = true;
				lockOverlay.classList.add("show");
				setStatus("warn", "需要密码");
				updateMeta();
				setTimeout(() => unlockInput.focus(), 50);
				return;
			}
			if (!res.ok) {
				setStatus("err", data.error || "加载失败");
				return;
			}
			applyLoadedNote(data);
		} catch {
			setStatus("err", "网络错误");
		}
	}

	function applyLoadedNote(data) {
		state.locked = false;
		lockOverlay.classList.remove("show");
		state.exists = Boolean(data.exists);
		state.version = Number(data.version || 0);
		state.hasPassword = Boolean(data.hasPassword);
		state.isReadonly = Boolean(data.isReadonly);
		state.expiresAt = data.expiresAt || null;
		state.accessMode = data.accessMode || CFG.accessMode;
		state.maxNoteBytes = data.maxNoteBytes || CFG.maxNoteBytes;
		state.defaultTtlSeconds = typeof data.defaultTtlSeconds === "number" ? data.defaultTtlSeconds : CFG.defaultTtlSeconds;
		editor.value = data.content || "";
		state.lastSavedContent = editor.value;
		state.dirty = false;

		if (state.exists) {
			if (!state.expiresAt) {
				selectClosestTtl(0);
			} else {
				const rem = Math.max(0, Math.round((state.expiresAt - Date.now()) / 1000));
				if (rem <= 900) selectClosestTtl(600);
				else if (rem <= 5400) selectClosestTtl(3600);
				else if (rem <= 129600) selectClosestTtl(86400);
				else selectClosestTtl(604800);
			}
			setStatus("ok", "已同步");
		} else {
			selectClosestTtl(state.defaultTtlSeconds);
			setStatus("ok", "就绪");
		}
		updateMeta();
	}

	async function saveNote(opts = {}) {
		if (state.locked) return false;
		clearTimeout(state.saveTimer);
		const content = editor.value;
		const bytes = utf8Bytes(content);
		if (bytes > state.maxNoteBytes) {
			setStatus("err", "超出大小上限");
			showToast("内容超过单篇上限 " + formatBytes(state.maxNoteBytes));
			return false;
		}
		state.saving = true;
		setStatus("saving", "保存中…");

		const body = {
			content,
			baseVersion: state.version,
			force: Boolean(opts.force),
		};
		if (typeof opts.ttlSeconds === "number") body.ttlSeconds = opts.ttlSeconds;
		else if (!state.exists) body.ttlSeconds = Number(ttlSelect.value);
		if (typeof opts.isReadonly === "boolean") body.isReadonly = opts.isReadonly;
		if (opts.password !== undefined) body.password = opts.password;

		try {
			const res = await fetch("/_api/notes/" + encodeURIComponent(CFG.slug), {
				method: "PUT",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(body),
				keepalive: Boolean(opts.keepalive),
			});
			const data = await res.json().catch(() => ({}));
			state.saving = false;

			if (res.status === 409 && data.conflict) {
				conflictBanner.classList.add("show");
				setStatus("warn", "版本冲突");
				return false;
			}
			if (res.status === 403 && data.code === "SITE_PASSCODE_REQUIRED") {
				setStatus("warn", "需写入口令");
				openSiteAuthModal();
				return false;
			}
			if (!res.ok) {
				setStatus("err", data.error || "保存失败");
				showToast(data.error || "保存失败");
				return false;
			}

			conflictBanner.classList.remove("show");
			if (data.deleted) {
				state.exists = false;
				state.version = 0;
				state.hasPassword = false;
				state.isReadonly = false;
				state.expiresAt = null;
				state.lastSavedContent = "";
				state.dirty = false;
				setStatus("ok", "已清空销毁");
			} else {
				state.exists = true;
				state.version = Number(data.version || state.version + 1);
				state.hasPassword = Boolean(data.hasPassword);
				state.isReadonly = Boolean(data.isReadonly);
				state.expiresAt = data.expiresAt || null;
				state.lastSavedContent = content;
				state.dirty = editor.value !== content;
				setStatus("ok", "已保存");
			}
			updateMeta();
			if (state.dirty) scheduleSave();
			return true;
		} catch {
			state.saving = false;
			setStatus("err", "保存失败");
			return false;
		}
	}

	function scheduleSave() {
		clearTimeout(state.saveTimer);
		state.saveTimer = setTimeout(() => {
			if (state.dirty && !state.saving) saveNote();
		}, 650);
	}

	editor.addEventListener("input", () => {
		state.dirty = editor.value !== state.lastSavedContent;
		updateMeta();
		if (state.dirty) {
			setStatus("saving", "待保存…");
			scheduleSave();
		}
	});

	editor.addEventListener("keydown", (e) => {
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
			e.preventDefault();
			saveNote();
		} else if (e.key === "Tab" && !editor.readOnly) {
			e.preventDefault();
			const start = editor.selectionStart;
			const end = editor.selectionEnd;
			editor.value = editor.value.slice(0, start) + "  " + editor.value.slice(end);
			editor.selectionStart = editor.selectionEnd = start + 2;
			editor.dispatchEvent(new Event("input"));
		}
	});

	document.addEventListener("visibilitychange", () => {
		if (document.visibilityState === "hidden" && state.dirty && !state.saving) {
			saveNote({ keepalive: true });
		}
	});
	window.addEventListener("pagehide", () => {
		if (state.dirty && !state.saving) {
			saveNote({ keepalive: true });
		}
	});

	slugForm.addEventListener("submit", (e) => {
		e.preventDefault();
		const next = slugInput.value.trim().replace(/^[/]+/, "");
		if (!next || next === CFG.slug) return;
		window.location.href = "/" + encodeURIComponent(next);
	});

	ttlSelect.addEventListener("change", () => {
		const ttlSeconds = Number(ttlSelect.value);
		if (editor.value.length > 0) {
			saveNote({ ttlSeconds });
		} else {
			showToast("已设置默认有效期，输入内容后生效");
		}
	});

	// Smart copy with fallback for older/HTTP/sandboxed VM browsers
	async function copyText(text) {
		if (navigator.clipboard && navigator.clipboard.writeText) {
			try {
				await navigator.clipboard.writeText(text);
				return true;
			} catch {
				// Fall through to execCommand
			}
		}
		try {
			const prevStart = editor.selectionStart;
			const prevEnd = editor.selectionEnd;
			editor.focus();
			editor.select();
			const ok = document.execCommand("copy");
			editor.setSelectionRange(prevStart, prevEnd);
			return ok;
		} catch {
			return false;
		}
	}

	copyBtn.addEventListener("click", async () => {
		if (!editor.value) {
			showToast("当前内容为空");
			return;
		}
		const ok = await copyText(editor.value);
		showToast(ok ? "已复制全部文本" : "复制受限，请按 Ctrl+A / Ctrl+C 手动复制");
	});

	selectBtn.addEventListener("click", () => {
		editor.focus();
		editor.select();
		showToast("已全选");
	});

	monoBtn.addEventListener("click", () => {
		const next = !editor.classList.contains("mono");
		editor.classList.toggle("mono", next);
		monoBtn.classList.toggle("active", next);
		localStorage.setItem("forgnote_mono", next ? "1" : "0");
	});

	themeBtn.addEventListener("click", () => {
		const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
		const next = cur === "dark" ? "light" : "dark";
		applyTheme(next);
		localStorage.setItem("forgnote_theme", next);
	});

	burnBtn.addEventListener("click", async () => {
		if (!state.burnArmed) {
			state.burnArmed = true;
			burnBtn.textContent = "确认销毁?";
			burnBtn.classList.add("confirming");
			clearTimeout(state.burnTimer);
			state.burnTimer = setTimeout(() => {
				state.burnArmed = false;
				burnBtn.textContent = "销毁";
				burnBtn.classList.remove("confirming");
			}, 3500);
			return;
		}
		clearTimeout(state.burnTimer);
		state.burnArmed = false;
		burnBtn.textContent = "销毁";
		burnBtn.classList.remove("confirming");
		try {
			const res = await fetch("/_api/notes/" + encodeURIComponent(CFG.slug), {
				method: "DELETE",
				credentials: "same-origin",
			});
			const data = await res.json().catch(() => ({}));
			if (res.status === 403 && data.code === "SITE_PASSCODE_REQUIRED") {
				openSiteAuthModal();
				return;
			}
			if (!res.ok) {
				showToast(data.error || "销毁失败");
				return;
			}
			editor.value = "";
			state.exists = false;
			state.version = 0;
			state.hasPassword = false;
			state.isReadonly = false;
			state.expiresAt = null;
			state.lastSavedContent = "";
			state.dirty = false;
			conflictBanner.classList.remove("show");
			setStatus("ok", "已销毁");
			updateMeta();
			showToast("笔记已彻底销毁");
		} catch {
			showToast("网络错误");
		}
	});

	$("reloadLatestBtn").addEventListener("click", () => loadNote());
	$("forceSaveBtn").addEventListener("click", () => saveNote({ force: true }));

	protectBtn.addEventListener("click", () => {
		notePwdInput.value = "";
		clearPwdCheck.checked = false;
		clearPwdRow.style.display = state.hasPassword ? "flex" : "none";
		readonlyCheck.checked = state.isReadonly;
		protectModal.classList.add("show");
		notePwdInput.focus();
	});
	$("protectCancelBtn").addEventListener("click", () => protectModal.classList.remove("show"));
	$("protectSaveBtn").addEventListener("click", async () => {
		if (!editor.value) {
			showToast("请先输入内容再启用保护");
			return;
		}
		const opts = {
			isReadonly: readonlyCheck.checked,
			force: true,
		};
		if (clearPwdCheck.checked) opts.password = null;
		else if (notePwdInput.value.trim()) opts.password = notePwdInput.value.trim();
		const ok = await saveNote(opts);
		if (ok) {
			protectModal.classList.remove("show");
			showToast("保护设置已更新");
		}
	});

	cliBtn.addEventListener("click", () => {
		const noteUrl = window.location.origin + "/" + encodeURIComponent(CFG.slug);
		const keyFlag = state.hasPassword ? ' -H "X-Note-Key: <密码>"' : "";
		$("cliReadCmd").textContent = "curl -sS" + keyFlag + " " + noteUrl;
		$("cliWriteCmd").textContent = "echo 'hello' | curl -sS -X PUT" + keyFlag + " --data-binary @- " + noteUrl;
		$("cliPsCmd").textContent = state.hasPassword
			? 'irm -Headers @{"X-Note-Key"="<密码>"} "' + noteUrl + '?raw=1"'
			: 'irm "' + noteUrl + '?raw=1"';
		$("cliDelCmd").textContent = "curl -sS -X DELETE" + keyFlag + " " + noteUrl;
		cliModal.classList.add("show");
	});
	$("cliCloseBtn").addEventListener("click", () => cliModal.classList.remove("show"));

	unlockForm.addEventListener("submit", async (e) => {
		e.preventDefault();
		unlockErr.textContent = "";
		try {
			const res = await fetch("/_api/notes/" + encodeURIComponent(CFG.slug) + "/unlock", {
				method: "POST",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ password: unlockInput.value }),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				unlockErr.textContent = data.error || "密码错误";
				return;
			}
			unlockInput.value = "";
			applyLoadedNote(data);
		} catch {
			unlockErr.textContent = "网络错误";
		}
	});

	function openSiteAuthModal() {
		siteAuthErr.textContent = "";
		siteAuthInput.value = "";
		siteAuthModal.classList.add("show");
		setTimeout(() => siteAuthInput.focus(), 50);
	}
	$("siteAuthCancelBtn").addEventListener("click", () => siteAuthModal.classList.remove("show"));
	siteAuthForm.addEventListener("submit", async (e) => {
		e.preventDefault();
		siteAuthErr.textContent = "";
		try {
			const res = await fetch("/_api/site-auth", {
				method: "POST",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ passcode: siteAuthInput.value }),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				siteAuthErr.textContent = data.error || "口令错误";
				return;
			}
			siteAuthModal.classList.remove("show");
			showToast("验证通过，正在保存…");
			saveNote();
		} catch {
			siteAuthErr.textContent = "网络错误";
		}
	});

	[protectModal, cliModal, siteAuthModal].forEach((m) => {
		m.addEventListener("click", (e) => {
			if (e.target === m) m.classList.remove("show");
		});
	});

	initPreferences();
	loadNote();
	setInterval(() => {
		if (state.exists && state.expiresAt) metaExpires.textContent = formatExpires(state.expiresAt);
	}, 30000);
})();
</script>
</body>
</html>`;
}
