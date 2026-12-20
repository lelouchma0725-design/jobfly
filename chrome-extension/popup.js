const $ = (id) => document.getElementById(id);

/* ── E2EE 密鑰（隱私第二層）：PBKDF2(密碼, 郵箱) → AES-GCM ── */
const _b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const _unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKeyB64(password, salt) {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: 100000, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"],
  );
  const raw = await crypto.subtle.exportKey("raw", key);
  return _b64(raw);
}

async function encryptText(keyB64, text) {
  const key = await crypto.subtle.importKey("raw", _unb64(keyB64), "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text));
  return _b64(iv) + "|" + _b64(ct);
}

async function decryptText(keyB64, data) {
  if (!data || !data.includes("|")) return null;
  try {
    const [ivS, ctS] = data.split("|");
    const key = await crypto.subtle.importKey("raw", _unb64(keyB64), "AES-GCM", false, ["decrypt"]);
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: _unb64(ivS) }, key, _unb64(ctS));
    return new TextDecoder().decode(pt);
  } catch {
    return null;
  }
}

const SENSITIVE_RE = /證件|证件|身份證|身份证|護照|护照|家庭|親屬|亲属|緊急聯繫|紧急联系|證件號|证件号|地址|邮编|郵編|電話|电话|手機|手机|姓名拼音|父|母/;

async function getKeyB64() {
  const st = await chrome.storage.session.get("rawKeyB64");
  return st.rawKeyB64 || null;
}

const SITE_RE = /citics\.com|gtht\.com|greenhouse\.io|lever\.co/;

function showSpinner(on) {
  const s = document.getElementById("spinner");
  if (s) s.style.display = on ? "block" : "none";
}

function showLogin(msg) {
  $("loginBox").style.display = "block";
  $("taskBox").style.display = "none";
  showSpinner(false);
  if (msg) {
    $("status").textContent = msg;
    $("status").className = "err";
  }
}

function isAuthError(e) {
  return !!e && (e.authExpired || String(e.message || e).includes("AUTH_EXPIRED"));
}

// 後台詳情採集進度顯示：只在消息變化時更新（避免覆蓋用戶操作提示）
let _lastDetailMsg = "";
let _detailTimer = null;
async function showDetailProgress() {
  try {
    const st = await chrome.storage.local.get("jobDetailProgress");
    const p = st.jobDetailProgress;
    if (p && p.msg && p.msg !== _lastDetailMsg) {
      _lastDetailMsg = p.msg;
      $("status").textContent = p.msg;
      $("status").className = p.done === -1 ? (p.msg.includes("完成") ? "ok" : "") : "";
    }
    if (p && p.done === -1 && _detailTimer) {
      clearInterval(_detailTimer);
      _detailTimer = null;
    }
  } catch { /* 忽略 */ }
}
void showDetailProgress();
_detailTimer = setInterval(() => void showDetailProgress(), 2000);

chrome.storage.local.get("token").then(({ token }) => {
  if (token) showTasks().catch((e) => isAuthError(e) && showLogin());
  else showLogin();
});

$("signin").addEventListener("click", async () => {
  const email = $("email").value.trim();
  const password = $("password").value;
  if (!email || !password) {
    $("status").textContent = "請填寫郵箱和密碼";
    $("status").className = "err";
    return;
  }
  // 點擊後立即進入加載狀態（轉圈 + 禁用按鈕）
  $("status").textContent = "正在登錄，請稍候…";
  $("status").className = "";
  showSpinner(true);
  $("signin").disabled = true;
  $("signin").textContent = "登錄中…";
  let r;
  try {
    r = await chrome.runtime.sendMessage({ type: "SIGNIN", email, password });
  } catch (e) {
    r = { ok: false, error: e?.message || "連線失敗" };
  }
  showSpinner(false);
  $("signin").disabled = false;
  $("signin").textContent = "登錄";
  if (r && r.ok) {
    // 派生 E2EE 密鑰（僅存瀏覽器 session；失敗不阻塞登錄）
    try {
      const keyB64 = await deriveKeyB64(password, "jobfly:" + email);
      await chrome.storage.session.set({ rawKeyB64: keyB64 });
    } catch { /* 密鑰派生失敗不影響登錄 */ }
    $("password").value = "";
    showSpinner(false);
    $("signin").disabled = false;
    $("signin").textContent = "登錄";
    $("status").textContent = "✅ 登錄成功。請點擊網頁任意位置關閉本彈窗，再重新點開插件圖標進入主界面。";
    $("status").className = "ok";
    try {
      await showTasks();
    } catch { /* 忽略 */ }
  } else {
    $("status").textContent = "登錄失敗: " + (r?.error || "未知錯誤") + "（請重新輸入）";
    $("status").className = "err";
    showSpinner(false);
    $("signin").disabled = false;
    $("signin").textContent = "登錄";
  }
});

$("refresh").addEventListener("click", () => {
  loadTasks().catch((e) => isAuthError(e) && showLogin());
});

async function showTasks() {
  $("loginBox").style.display = "none";
  $("taskBox").style.display = "block";
  await loadTasks();
}

async function loadTasks() {
  $("status").textContent = "讀取任務…";
  let r;
  try {
    r = await chrome.runtime.sendMessage({ type: "TASKS" });
  } catch (e) {
    $("status").textContent = "讀取失敗: " + (e?.message || e);
    $("status").className = "err";
    return;
  }
  if (!r || !r.ok) {
    if (isAuthError(r?.error)) {
      showLogin();
      return;
    }
    $("status").textContent = "讀取失敗: " + (r?.error || "");
    $("status").className = "err";
    return;
  }
  const box = $("tasks");
  box.innerHTML = "";
  if (!r.tasks.length) {
    box.innerHTML = '<p class="muted">暫無待處理投遞任務</p>';
    $("status").textContent = "";
    return;
  }
  for (const t of r.tasks) {
    const div = document.createElement("div");
    div.className = "task";
    div.innerHTML =
      `<b>${t.company_name} · ${t.title}</b>` +
      `<span class="muted">${t.task_type}</span>`;
    const btn = document.createElement("button");
    btn.className = "primary";
    btn.textContent = "開始填報此頁";
    btn.addEventListener("click", () => runAction("FILL", { taskId: t.id }));
    div.appendChild(btn);
    box.appendChild(div);
  }
  $("status").textContent = "";
}

function detectListSite(url) {
  const u = url || "";
  if (u.includes("jobsdb.com")) return "jobsdb";
  if (u.includes("ctgoodjobs.hk")) return "ctgoodjobs";
  if (u.includes("liepin.com")) return "liepin";
  if (u.includes("51job.com")) return "job51";
  if (u.includes("zhaopin.com")) return "zhaopin";
  return "";
}

/** 職位列表採集：第三方招聘站搜索結果頁 → 回傳入庫。 */
async function collectMihoyoDetails() {
  $("status").textContent = "正在查詢米哈遊崗位…";
  $("status").className = "";
  try {
    const r = await bg("JOBS_FOR_DETAIL", { site: "mihoyo", limit: 200 });
    if (!r || !r.ok) throw new Error(r?.error || "查詢失敗");
    const jobs = (r.out && r.out.jobs) || [];
    if (!jobs.length) {
      $("status").textContent = "米哈遊崗位詳情已全部採集 ✓";
      $("status").className = "ok";
      return;
    }
    $("status").textContent = `發現 ${jobs.length} 個米哈遊崗位需採詳情（約 ${Math.ceil((jobs.length * 9) / 60)} 分鐘，請保持 jobs.mihoyo.com 標籤打開且已登錄，不要操作瀏覽器）…`;
    await bg("JOB_DETAIL_COLLECT", { site: "mihoyo", jobs, batch: jobs.length });
  } catch (e) {
    $("status").textContent = "操作失敗: " + (e?.message || e);
    $("status").className = "err";
  }
}

async function backfillMissingCompany() {
  $("status").textContent = "正在查詢缺失公司名的崗位…";
  $("status").className = "";
  try {
    const r = await bg("BACKFILL_MISSING", {});
    if (!r || !r.ok) throw new Error(r?.error || "查詢失敗");
    const jobs = (r.out && r.out.jobs) || [];
    if (!jobs.length) {
      $("status").textContent = "沒有缺失公司名的崗位了 ✓";
      $("status").className = "ok";
      return;
    }
    $("status").textContent = `發現 ${jobs.length} 個缺失公司名的崗位，開始逐個打開詳情頁回填（請不要操作瀏覽器）…`;
    const batch = Number(document.getElementById("detailBatch")?.value || 100);
    await bg("JOB_DETAIL_COLLECT", { site: "jobsdb", jobs, batch });
  } catch (e) {
    $("status").textContent = "操作失敗: " + (e?.message || e);
    $("status").className = "err";
  }
}

async function collectJobList() {
  showSpinner(true);
  $("status").textContent = "正在識別頁面職位卡片…";
  $("status").className = "";
  try {
    const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = active;
    if (!tab || !tab.url || !/^https?:/.test(tab.url)) {
      throw new Error("請先打開招聘網站搜索結果頁");
    }
    const site = detectListSite(tab.url);
    if (!site) {
      throw new Error("當前頁面不是支援的招聘站點（JobsDB/CTgoodjobs/獵聘/前程無憂/智聯）");
    }
    $("status").textContent = `正在滾動加載更多職位…`;
    try {
      await inject(tab, () => {
        const w = window.__jrpa_sync__;
        if (w && w.scrollLoadMore) return w.scrollLoadMore(10);
        return 0;
      });
    } catch { /* 忽略 */ }
    $("status").textContent = `正在採集 ${site} 頁面職位…`;
    const frames = await inject(tab, (s) => {
      const w = window.__jrpa_sync__;
      if (!w || !w.collectJobList) return null;
      const r = w.collectJobList(s);
      return JSON.stringify(r);
    }, [site]);
    // 注入後再檢查頁面腳本狀態（診斷用）
    let pageState = "";
    try {
      const probe = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () =>
          JSON.stringify({
            has: !!window.__jrpa_sync__,
            hasCL: typeof (window.__jrpa_sync__ && window.__jrpa_sync__.collectJobList),
            v4: !!window.__jrpa_run_v4__,
          }),
      });
      pageState = (probe && probe[0] && probe[0].result) || "";
    } catch (e) {
      pageState = "probe錯誤:" + (e?.message || e);
    }
    let all = [];
    for (const fr of frames || []) {
      if (typeof fr === "string") {
        try {
          const parsed = JSON.parse(fr);
          if (parsed && parsed.jobs) all = all.concat(parsed.jobs);
        } catch { /* 忽略 */ }
      } else if (fr && fr.jobs) {
        all = all.concat(fr.jobs);
      }
    }
    if (!all.length) {
      let debug = "";
      for (const fr of frames || []) {
        if (typeof fr === "string") {
          try {
            const d = JSON.parse(fr);
            if (d && d.debug) debug = d.debug;
          } catch { /* 忽略 */ }
        } else if (fr && fr.debug) debug = fr.debug;
      }
      throw new Error(
        "本頁未識別到職位卡片。" + (debug || "（無診斷信息）") +
        (pageState ? " ｜頁面狀態:" + pageState : "") +
        (__lastInjectErr ? " ｜" + __lastInjectErr : "")
      );
    }
    $("status").textContent = `已識別 ${all.length} 個職位，正在入庫…`;
    const r = await bg("JOB_LIST_INGEST", { site, jobs: all });
    if (r && r.ok) {
      // 自動開始後台詳情採集（逐個點開職位頁採集職責/薪資），彈窗可關閉
      const batch = Number(document.getElementById("detailBatch")?.value || 100);
      await bg("JOB_DETAIL_COLLECT", { site, jobs: all, batch });
      $("status").textContent =
        `✅ 已入庫 ${r.out.new ?? 0} 個新職位。詳情採集已在後台開始（約 2 分鐘，可關閉本彈窗），完成後到「我的匹配」查看。`;
      $("status").className = "ok";
    } else {
      $("status").textContent = "入庫失敗: " + (r?.error || "");
      $("status").className = "err";
    }
  } catch (e) {
    $("status").textContent = "採集失敗: " + (e?.message || e);
    $("status").className = "err";
  }
  showSpinner(false);
}

/** 選目標頁籤：優先當前活動頁（若是官網）；否則找最近訪問的官網頁籤。 */
async function pickTab() {
  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (active && active.url && SITE_RE.test(active.url)) return active;
  const all = await chrome.tabs.query({ currentWindow: true });
  const site = all.filter((t) => t.url && SITE_RE.test(t.url));
  return site[site.length - 1] || active;
}

/** 頁面注入：先頂層幀注入庫並執行；文件注入失敗時改用字符串 eval 兜底。 */
let __lastInjectErr = "";
async function inject(tab, func, args = []) {
  __lastInjectErr = "";
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"],
    });
    await new Promise((r) => setTimeout(r, 400));
  } catch (e) {
    __lastInjectErr = "文件注入失敗:" + (e?.message || e) + "；";
    // 兜底：讀取腳本內容，以字符串形式注入並執行
    try {
      const url = chrome.runtime.getURL("content.js");
      const resp = await fetch(url);
      const code = await resp.text();
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (c) => {
          try { (0, eval)(c); return "eval-ok"; } catch (err) { return "eval-err:" + (err && err.message); }
        },
        args: [code],
      });
      await new Promise((r) => setTimeout(r, 400));
    } catch (e2) {
      __lastInjectErr += "字符串注入失敗:" + (e2?.message || e2);
    }
  }
  try {
    // 優先在頂層（主文檔）執行；職位列表通常在主文檔，iframe 常因跨域失敗
    const out = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func, args });
    return (out || []).map((o) => o.result).filter((r) => r != null);
  } catch {
    try {
      const out = await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        func,
        args,
      });
      return (out || []).map((o) => o.result).filter((r) => r != null);
    } catch {
      return [];
    }
  }
}

/** 頁面右下角面板（同步注入，立刻可見）。 */
function pagePanel(lines) {
  return (lines) => window.__jrpa_sync__.panel("JobsComing RPA", lines);
}

async function bg(type, payload) {
  return chrome.runtime.sendMessage({ type, ...payload });
}

/** 主操作編排：所有後台請求在 popup 完成，頁面只做同步小動作。 */
async function runAction(type, extra) {
  $("status").textContent = "執行中…";
  $("status").className = "";
  try {
    const tab = await pickTab();
    if (!tab || !tab.url || !/^https?:/.test(tab.url)) {
      throw new Error("請先切換到官網頁面（當前是瀏覽器內部頁面）");
    }
    if (type === "SCRAPE") {
      const pageType = $("pageType").value;
      const frames = await inject(
        tab,
        () => window.__jrpa_sync__.collect(),
      );
      const fields = (frames || []).flat();
      const panelArgs = [[{ text: `頁面共識別到 ${fields ? fields.length : 0} 個欄位`, ok: null },
          { text: "正在連線 JobsComing 後台…", ok: null }]];
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (ls) => {
          window.__jrpa_sync__.panel("回傳簡歷資料", ls);
          return true;
        },
        args: panelArgs,
      });
      const r = await bg("SCRAPE_SAVE", { site: tab.url ? new URL(tab.url).hostname : "", pageType, fields: fields || [] });
      if (r && r.ok) {
        $("status").textContent = `✅ 已回傳 ${r.out.saved} 個字段到元信息表`;
        $("status").className = "ok";
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: (n) => {
            window.__jrpa_sync__.panel("回傳簡歷資料", [{ text: `✅ 已回傳 ${n} 個字段到元信息表`, ok: true }]);
            return true;
          },
          args: [r.out.saved],
        });
      } else {
        $("status").textContent = "回傳失敗: " + (r?.error || "");
        $("status").className = "err";
      }
      return;
    }
    if (type === "FILL_RESUME") {
      const pageType = $("pageType").value;
      const r = await bg("RPA_FIELDS", {});
      if (!r || !r.ok) throw new Error("讀取元信息失敗: " + (r?.error || ""));
      // 敏感字段本地解密
      const keyB64 = await getKeyB64();
      let entries = r.fields || [];
      // 拼音聯想：從姓名生成姓/名拼音
      const nameEntry = entries.find((e) => String(e.label || "").split("｜").pop() === "姓名");
      const nameVal = nameEntry ? String(nameEntry.value || "").trim() : "";
      if (nameVal) {
        try {
          const py = await bg("PINYIN", { name: nameVal });
          if (py && py.ok && (py.out.surname_pinyin || py.out.given_pinyin)) {
            entries = entries.concat([
              { label: "姓（拼音）", value: py.out.surname_pinyin, source: "pinyin" },
              { label: "名（拼音）", value: py.out.given_pinyin, source: "pinyin" },
            ]);
          }
        } catch { /* 忽略 */ }
      }
      if (keyB64) {
        entries = await Promise.all(entries.map(async (e) => {
          if (e.encrypted) {
            const pt = await decryptText(keyB64, e.encrypted);
            if (pt != null) return { ...e, value: pt };
          }
          return e;
        }));
      }
      const frames = await inject(
        tab,
        (ents) => window.__jrpa_sync__.fill(ents),
        [entries],
      );
      let filled = 0;
      const skipped = [];
      for (const res of frames || []) {
        filled += res ? res.filled : 0;
        if (res) skipped.push(...(res.skipped || []));
      }
      $("status").textContent =
        `✅ 已填寫 ${filled} 個欄位` +
        (skipped.length ? `｜未匹配 ${skipped.length} 個：${skipped.slice(0, 8).join("、")}…` : "");
      $("status").className = "ok";
      return;
    }
    if (type === "VERIFY") {
      const pageType = $("pageType").value;
      const compareWith = $("compareWith").value;
      const frames = await inject(tab, () => window.__jrpa_sync__.collect());
      const fields = (frames || []).flat();
      const r = await bg("RPA_VERIFY", {
        site: tab.url ? new URL(tab.url).hostname : "",
        pageType,
        compareWith,
        fields: fields || [],
      });
      if (r && r.ok && r.out.ok) {
        $("status").textContent = r.out.summary;
        $("status").className = "ok";
      } else {
        $("status").textContent = "校驗失敗: " + ((r && r.out && r.out.error) || r?.error || "");
        $("status").className = "err";
      }
      return;
    }
    if (type === "FILL") {
      const r = await bg("FILL_PLAN", { taskId: extra.taskId });
      if (!r || !r.ok) throw new Error("獲取填寫方案失敗: " + (r?.error || ""));
      const frames = await inject(
        tab,
        (machine) => window.__jrpa_sync__.fill(machine),
        [r.plan.machine_fields || []],
      );
      let filled = 0;
      const skipped = [];
      for (const res of frames || []) {
        filled += res ? res.filled : 0;
        if (res) skipped.push(...(res.skipped || []));
      }
      let note = `✅ 已填寫 ${filled} 個欄位`;
      if (skipped.length) note += "，未匹配: " + skipped.slice(0, 6).join("、");
      $("status").textContent = note;
      $("status").className = "ok";
      return;
    }
    $("status").textContent = "未知操作";
    $("status").className = "err";
  } catch (e) {
    $("status").textContent = "操作失敗: " + (e?.message || e);
    $("status").className = "err";
  }
}

$("scrape").addEventListener("click", () => runAction("SCRAPE", {}));
const btnJobList = document.getElementById("btn-joblist");
if (btnJobList) btnJobList.addEventListener("click", () => void collectJobList());
const btnBackfill = document.getElementById("btn-backfill");
if (btnBackfill) btnBackfill.addEventListener("click", () => void backfillMissingCompany());
const btnMihoyo = document.getElementById("btn-mihoyo");
if (btnMihoyo) btnMihoyo.addEventListener("click", () => void collectMihoyoDetails());
$("fillResume").addEventListener("click", () => runAction("FILL_RESUME", {}));
$("verify").addEventListener("click", () => runAction("VERIFY", {}));
