/* 米哈遊職位詳情全量抓取（需已登錄 jobs.mihoyo.com）
 * 用法：在 jobs.mihoyo.com 任意頁面按 F12 → Console → 粘貼本腳本 → 回車
 * 完成後自動下載 mihoyo_details.json（含 866 個職位的詳情數據）
 */
(async () => {
  const log = (m) => console.log("[米哈遊抓取]", m);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ids = new Set();
  log("第一步：收集全部職位 ID…");
  for (const ht of [0, 1]) {
    for (let p = 1; p <= 30; p++) {
      try {
        const r = await fetch("https://ats.openout.mihoyo.com/ats-portal/v1/job/list", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pageNo: p, pageSize: 50, channelDetailIds: [1], hireType: ht }),
        });
        const d = await r.json();
        const items = (d.data && d.data.list) || [];
        if (!items.length) break;
        items.forEach((i) => i.id && ids.add(String(i.id)));
        await sleep(300);
      } catch (e) {
        log(`列表失敗 ht=${ht} p=${p}: ${e.message}`);
        break;
      }
    }
  }
  log(`共 ${ids.size} 個職位，第二步：逐個抓詳情…`);
  const details = [];
  let idx = 0;
  for (const id of ids) {
    idx++;
    try {
      const r = await fetch("https://ats.openout.mihoyo.com/ats-portal/v1/job/detail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: id }),
      });
      const d = await r.json();
      details.push({ id, data: d });
    } catch (e) {
      /* 忽略 */
    }
    await sleep(350);
    if (idx % 100 === 0) log(`進度 ${idx}/${ids.size}`);
  }
  const okN = details.filter((x) => x.data && x.data.code === 0).length;
  log(`完成：${details.length} 條（成功 ${okN}），正在下載 JSON…`);
  const blob = new Blob([JSON.stringify(details)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "mihoyo_details.json";
  a.click();
  log("下載完成，請把 mihoyo_details.json 保存到 Downloads 文件夾並告訴我");
})();
