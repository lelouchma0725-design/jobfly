/**
 * 截圖用假資料後端（僅本地截圖使用，不屬於交付物）。
 * 資料全部為虛構演示資料：姓名、電話、郵箱、證件號均為佔位值或打碼值；
 * 郵箱統一使用 example.com（保留域名）；公司與崗位用於界面展示。
 */
const http = require("http");

const UID = "11111111-1111-1111-1111-111111111111";
const now = "2026-11-28T10:24:00+08:00";

const ME = {
  full_name: "王思远",
  email: "wang.siyuan@example.com",
  phone: "138****0000",
};

const HARD_FACTS = {
  total_years: 5,
  visa_status: "无需工作签证",
  preferred_locations: ["深圳", "杭州"],
  salary_expectation: "月薪4.5万",
  availability: "一个月内到岗",
  work_authorization: "中国大陆",
};

const SKILLS = [
  { name: "Java", level: 4, years: 5 },
  { name: "Spring Boot", level: 4, years: 5 },
  { name: "MySQL", level: 4, years: 5 },
  { name: "Redis", level: 3, years: 4 },
  { name: "Kafka", level: 3, years: 3 },
  { name: "Go", level: 3, years: 2 },
  { name: "Kubernetes", level: 3, years: 2 },
];

const EXPERIENCES = [
  {
    company: "星澜科技", title: "高级后端工程师",
    start: "2023-04", end: "2025-11",
    bullets: ["主导交易核心链路重构，接口 P95 由 480ms 降至 120ms",
              "落地分库分表与读写分离方案，单库压力下降 60%"],
  },
  {
    company: "云枢数据", title: "后端开发工程师",
    start: "2020-07", end: "2023-03",
    bullets: ["参与数据服务平台建设，日均处理埋点数据 2 亿条",
              "设计幂等与重试机制，把对账差错率降到万分之一以内"],
  },
];

const EDUCATION = [
  { school: "华南理工大学", degree: "工学学士", major: "计算机科学与技术" },
];

const PROFILE = {
  id: "p-1",
  summary: "五年互联网后端开发经验，专注交易与数据链路，擅长高并发场景下的性能优化与服务治理。",
  skills: SKILLS,
  experiences: EXPERIENCES,
  education: EDUCATION,
  hard_facts: HARD_FACTS,
  suggested_roles: [
    { title: "后端开发工程师", fit_score: 92,
      reasons: ["5 年 Java 后端经验，主责交易链路", "有高并发与分库分表落地案例"],
      demand_note: "电商与本地生活业务持续招聘有交易系统经验的后端工程师" },
    { title: "分布式系统研发", fit_score: 88,
      reasons: ["熟悉服务治理、限流降级与缓存设计", "有 Kafka 与存储中间件使用经验"],
      demand_note: "基础架构团队对分布式存储与中间件方向需求稳定" },
    { title: "云原生平台开发", fit_score: 85,
      reasons: ["熟悉 Docker 与 Kubernetes 日常运维", "参与过服务容器化迁移"],
      demand_note: "云平台与 DevOps 方向岗位数量持续增长" },
  ],
  generated_at: now,
};

const INFO_FIELDS = [
  { key: "期望城市", value: "深圳、杭州", source: "user", updated_at: now, sensitive: false },
  { key: "期望薪資", value: "月薪4.5万", source: "user", updated_at: now, sensitive: false },
  { key: "可到崗時間", value: "一个月内到岗", source: "user", updated_at: now, sensitive: false },
  { key: "工作年限", value: "5", source: "resume", updated_at: now, sensitive: false },
  { key: "姓名（簡歷提取）", value: "王思远", source: "resume", updated_at: now, sensitive: false },
  { key: "學歷", value: "本科 · 计算机科学与技术", source: "resume", updated_at: now, sensitive: false },
  { key: "手機", value: "138****0000", source: "user", updated_at: now, sensitive: true },
  { key: "電子郵箱", value: "wan*******@example.com", source: "user", updated_at: now, sensitive: true },
  { key: "證件類型 身份證 | 證件號碼", value: "****", source: "user", updated_at: now, sensitive: true },
  { key: "緊急聯繫人 | 緊急聯繫人手機", value: "****", source: "user", updated_at: now, sensitive: true },
  { key: "請填寫自我評價",
    value: "五年互联网后端开发经验，熟悉交易链路与数据服务；做事偏工程化，习惯用监控与压测数据验证改动效果。",
    source: "website", updated_at: now, sensitive: false },
  { key: "請填寫愛好及專長", value: "爱好：跑步、羽毛球、开源项目；专长：高并发系统设计与性能调优。",
    source: "website", updated_at: now, sensitive: false },
];

const DOCS = [
  { id: "d-1", doc_type: "resume", file_name: "王思远_后端开发_简历.pdf", mime: "application/pdf",
    size_bytes: 361204, parse_status: "parsed", is_active: true, lang: "zh", created_at: now },
  { id: "d-2", doc_type: "cover_letter", file_name: "CoverLetter_腾讯_后端开发.docx",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", size_bytes: 16480,
    parse_status: "parsed", is_active: true, lang: "zh", created_at: now },
  { id: "d-3", doc_type: "certificate", file_name: "软考中级_软件设计师.pdf", mime: "application/pdf",
    size_bytes: 208411, parse_status: "parsed", is_active: false, lang: "zh", created_at: now },
];

const COMPANIES = [
  { id: "c-1", company_name: "腾讯", aliases: ["Tencent"], careers_url: "https://careers.tencent.com", platform: "official", notes: "互联网 · 社交与内容", is_active: true, created_at: now },
  { id: "c-2", company_name: "美团", aliases: ["Meituan"], careers_url: "https://zhaopin.meituan.com", platform: "official", notes: "互联网 · 本地生活", is_active: true, created_at: now },
  { id: "c-3", company_name: "字节跳动", aliases: ["ByteDance"], careers_url: "https://jobs.bytedance.com", platform: "official", notes: "互联网 · 内容与办公", is_active: true, created_at: now },
  { id: "c-4", company_name: "网易", aliases: ["NetEase"], careers_url: "https://hr.163.com", platform: "official", notes: "互联网 · 游戏与音乐", is_active: true, created_at: now },
  { id: "c-5", company_name: "携程", aliases: ["Ctrip"], careers_url: "https://job.ctrip.com", platform: "official", notes: "在线旅游", is_active: true, created_at: now },
  { id: "c-6", company_name: "京东", aliases: ["JD"], careers_url: "https://zhaopin.jd.com", platform: "official", notes: "电商 · 供应链", is_active: false, created_at: now },
];

const ACCOUNTS = [
  { id: "a-1", platform: "official", label: "腾讯 招聘官网", login_masked: "wa****00", status: "ok", last_login_at: now, last_error: null },
  { id: "a-2", platform: "official", label: "美团 招聘官网", login_masked: "wa****00", status: "ok", last_login_at: now, last_error: null },
  { id: "a-3", platform: "linkedin", label: "LinkedIn", login_masked: "wa****00", status: "expired", last_login_at: null, last_error: "登录态失效，需重新授权" },
];

const SETTINGS = {
  ai_optimize_resume: true,
  ai_optimize_cover_letter: true,
  match_threshold: 80,
  auto_apply_mode: "threshold",
  apply_rate_limit_min: 5,
  push_time_local: "08:00",
  timezone: "Asia/Shanghai",
  daily_digest_enabled: true,
  login_expiry_notify: true,
  preferred_locations: ["深圳", "杭州"],
  location_weight: 10,
  campus_preference: "both",
  org_preference: "both",
};

const MATCHES = [
  ["m-1", "j-1", 92, 95, "腾讯", "后端开发工程师（Java）(T12345)", "深圳", "平台研发部", "new"],
  ["m-2", "j-2", 92, 94, "腾讯", "分布式存储研发工程师(T12788)", "深圳", "基础架构部", "new"],
  ["m-3", "j-3", 90, 92, "美团", "服务端开发工程师（到店事业群）", "北京", "到店研发中心", "pushed"],
  ["m-4", "j-4", 88, 90, "字节跳动", "后端研发工程师-飞书", "杭州", "飞书研发", "new"],
  ["m-5", "j-5", 88, 89, "网易", "游戏服务端开发工程师", "广州", "游戏事业部", "new"],
  ["m-6", "j-6", 87, 88, "携程", "酒店业务后端开发工程师", "上海", "酒店研发部", "new"],
  ["m-7", "j-7", 86, 87, "京东", "交易平台后端开发工程师", "北京", "零售研发部", "pushed"],
  ["m-8", "j-8", 84, 85, "字节跳动", "数据平台研发工程师", "杭州", "数据平台", "new"],
].map(([id, posting_id, ms, ps, company, title, location, department, status]) => ({
  id, posting_id, match_score: ms, priority_score: ps, is_campus: false,
  org_level: "headquarter", department, directions: ["后端开发", "分布式系统"],
  direction_scores: [
    { direction: "后端开发", match_score: ms, reasons: ["5 年 Java 后端经验", "有高并发交易系统落地案例"] },
    { direction: "分布式系统", match_score: ms - 4, reasons: ["熟悉缓存与消息中间件"] },
  ],
  hard_failures: [], reasons: ["工作年限匹配", "期望城市命中", "技能覆盖度高"],
  score_breakdown: { base: ms - 6, location: 10, campus: 0, org: 4, total: ps },
  status, company_name: company, title, location,
  apply_url: "https://example.com/apply",
}));

const JOBS = [
  ["j-1", "腾讯", "后端开发工程师（Java）(T12345)", "深圳", "平台研发部"],
  ["j-2", "腾讯", "分布式存储研发工程师(T12788)", "深圳", "基础架构部"],
  ["j-3", "美团", "服务端开发工程师（到店事业群）", "北京", "到店研发中心"],
  ["j-4", "字节跳动", "后端研发工程师-飞书", "杭州", "飞书研发"],
  ["j-5", "网易", "游戏服务端开发工程师", "广州", "游戏事业部"],
  ["j-6", "携程", "酒店业务后端开发工程师", "上海", "酒店研发部"],
  ["j-7", "京东", "交易平台后端开发工程师", "北京", "零售研发部"],
  ["j-8", "字节跳动", "数据平台研发工程师", "杭州", "数据平台"],
].map(([id, company, title, location, department], i) => ({
  id, company_name: company, title, location, department, source: "official",
  apply_url: "https://example.com/apply", first_seen_at: now,
  match_score: 92 - i * 2, match_status: i < 2 ? "new" : "pushed",
  is_campus: false, org_level: "headquarter",
}));

const APPS = [
  ["ap-1", "submitted", "投递成功", "腾讯", "后端开发工程师（Java）(T12345)", "深圳", 92],
  ["ap-2", "submitted", "投递成功", "腾讯", "分布式存储研发工程师(T12788)", "深圳", 92],
  ["ap-3", "needs_input", "表单已填写并尝试提交，但未能确认结果", "美团", "服务端开发工程师（到店事业群）", "北京", 88],
  ["ap-4", "queued", "等待调度器处理", "字节跳动", "后端研发工程师-飞书", "杭州", 88],
  ["ap-5", "in_progress", "正在填写申请表单", "网易", "游戏服务端开发工程师", "广州", 87],
  ["ap-6", "failed_retryable", "官网响应超时，将自动重试", "携程", "酒店业务后端开发工程师", "上海", 86],
].map(([id, status, reason, company, title, location, score]) => ({
  id, status, status_reason: reason, attempts_count: status === "failed_retryable" ? 2 : 1,
  next_retry_at: null, submitted_at: status === "submitted" ? now : null, created_at: now,
  company_name: company, title, location, apply_url: "https://example.com/apply",
  source: "official", match_score: score,
}));

const TASKS = [
  {
    id: "t-1", task_type: "confirm_content",
    question: "美团「服务端开发工程师（到店事业群）」的申请表单已自动填写并尝试提交，但未能确认提交结果。"
      + "请在官方招聘入口核对并完成提交后，回到此处勾选确认。",
    options: {
      external_ref: { label: "申请编号/确认信息（可选）", type: "text" },
      confirmed: { label: "我已在官网提交申请", type: "checkbox" },
    },
    status: "open", created_at: now, expires_at: "2026-11-30T10:24:00+08:00",
    application_status: "needs_input", company_name: "美团", title: "服务端开发工程师（到店事业群）",
  },
  {
    id: "t-2", task_type: "captcha",
    question: "字节跳动招聘官网出现图形验证码，请打开官网完成验证并登录后，点击「已处理」。",
    options: { confirm: { label: "我已处理验证码", type: "checkbox" } },
    status: "open", created_at: now, expires_at: "2026-11-30T10:24:00+08:00",
    application_status: "needs_input", company_name: "字节跳动", title: "后端研发工程师-飞书",
  },
];

const CONVS = [
  { id: "cv-1", title: "帮我查一下腾讯...", updated_at: now, messages_count: 4 },
  { id: "cv-2", title: "帮我采集并匹配一批岗位", updated_at: now, messages_count: 6 },
  { id: "cv-3", title: "帮我找一下网易的岗位", updated_at: now, messages_count: 3 },
  { id: "cv-4", title: "我的投递进度如何", updated_at: now, messages_count: 5 },
  { id: "cv-5", title: "不考虑外包岗位", updated_at: now, messages_count: 2 },
];

const CHAT_SAMPLE = [
  { role: "assistant", content: "你好！我是你的 AI 求职管家 🤖\n我可以帮你：查看求职状态、采集最新岗位、分析贴合度、管理投递进度。\n直接告诉我你想做什么，或者点下面的快捷操作。" },
  { role: "user", content: "帮我查一下腾讯最适合我的 3 个岗位" },
  { role: "assistant", content: "腾讯目前贴合度最高的 3 个岗位如下：\n\n1. **后端开发工程师（Java）(T12345)** — 92 分 ｜ 深圳\n2. **分布式存储研发工程师(T12788)** — 92 分 ｜ 深圳\n3. **后端研发工程师-飞书** — 88 分 ｜ 杭州\n\n这三个岗位并列最高分。如果你想看某个岗位的具体分数构成，或直接投递，告诉我就行。" },
  { role: "user", content: "帮我投递第一个和第二个" },
  { role: "assistant", content: "已把这两个岗位加入投递队列：\n\n- 腾讯 · 后端开发工程师（Java）(T12345) → 排队中\n- 腾讯 · 分布式存储研发工程师(T12788) → 排队中\n\n投递完成后我会在「投递记录」里更新状态；如果官网需要验证码，会生成「待处理」任务等你确认。" },
];

const ADMIN_STATS = {
  users: 1, active_postings: 1864, matches_24h: 96, applications_total: 37,
  applications_submitted_24h: 5, open_manual_tasks: 2, platform_accounts_issue: 1,
  collected_today: 42,
  llm_usage: { calls: 342, tokens_in: 486200, tokens_out: 81240 },
};

const ADMIN_USERS = [
  { id: UID, email: ME.email, role: "user", created_at: "2026-09-01T09:00:00+08:00",
    disabled: false, applications: 37, matches: 96 },
];

const ADMIN_ADAPTERS = [
  { adapter: "official", last_run_at: now, last_success_at: now, success_count: 33,
    fail_count: 2, last_error: null, avg_duration_ms: 8120 },
];

const ROUTES = [
  ["GET", /^\/api\/me$/, () => ME],
  ["PATCH", /^\/api\/me$/, () => ({ ok: true })],
  ["GET", /^\/api\/me\/profile-full$/, () => ({
    basic: ME,
    profile: {
      hard_facts: HARD_FACTS, education: EDUCATION, experiences: EXPERIENCES,
      skills: SKILLS, summary: PROFILE.summary, generated_at: now,
    },
    info_fields: INFO_FIELDS,
  })],
  ["GET", /^\/api\/me\/info-fields$/, () => INFO_FIELDS],
  ["PUT", /^\/api\/me\/info-fields.*$/, () => ({ ok: true })],
  ["GET", /^\/api\/me\/settings$/, () => SETTINGS],
  ["PATCH", /^\/api\/me\/settings$/, () => SETTINGS],
  ["GET", /^\/api\/me\/push-channels$/, () => ({})],
  ["GET", /^\/api\/profile$/, () => PROFILE],
  ["POST", /^\/api\/profile\/generate$/, () => PROFILE],
  ["GET", /^\/api\/documents.*$/, () => ({ items: DOCS, total: DOCS.length, limit: 20, offset: 0 })],
  ["GET", /^\/api\/companies$/, () => COMPANIES],
  ["GET", /^\/api\/accounts$/, () => ACCOUNTS],
  ["GET", /^\/api\/matches\/rematch-status$/, () => ({ running: false })],
  ["POST", /^\/api\/matches\/rematch$/, () => ({ ok: true, queued: 0 })],
  ["GET", /^\/api\/matches.*$/, () => ({ items: MATCHES, total: 1864, limit: 20, offset: 0 })],
  ["GET", /^\/api\/jobs\/collect-status$/, () => ({
    running: false, finished_at: now,
    report: { new: 0, updated: 42, matched: 0, errors: 0, collected: 42 },
  })],
  ["POST", /^\/api\/jobs\/collect\/run$/, () => ({ started: true, companies: 5 })],
  ["GET", /^\/api\/jobs\/.+$/, () => ({ ...JOBS[0], description_text: "岗位职责：\n1. 负责交易链路核心服务的开发与维护；\n2. 参与高并发场景下的性能优化与容量规划。", reasons: [], hard_failures: [] })],
  ["GET", /^\/api\/jobs.*$/, () => ({ items: JOBS, total: 1864, limit: 20, offset: 0 })],
  ["GET", /^\/api\/applications.*$/, () => ({ items: APPS, total: 37, limit: 20, offset: 0 })],
  ["POST", /^\/api\/applications\/run$/, () => ({ created: 2, processed: 2 })],
  ["GET", /^\/api\/manual-tasks.*$/, () => TASKS],
  ["POST", /^\/api\/manual-tasks\/.+\/answer$/, () => ({ task: "answered", application: { status: "submitted" } })],
  ["GET", /^\/api\/manual-tasks\/.+\/fill-plan$/, () => ({
    fields: {}, copy_text: "姓名：王思远\n手機：138****0000\n郵箱：wan*******@example.com",
    machine_fields: [], resume: null, company: "美团", title: "服务端开发工程师（到店事业群）",
    apply_url: "https://example.com/apply",
  })],
  ["GET", /^\/api\/chat\/conversations$/, () => CONVS],
  ["GET", /^\/api\/chat\/conversations\/.+$/, () => ({ messages: CHAT_SAMPLE })],
  ["POST", /^\/api\/chat$/, () => ({
    conversation_id: "cv-1",
    reply: "腾讯目前贴合度最高的 3 个岗位如下：\n\n"
      + "1. **后端开发工程师（Java）(T12345)** — 92 分 ｜ 深圳\n"
      + "2. **分布式存储研发工程师(T12788)** — 92 分 ｜ 深圳\n"
      + "3. **后端研发工程师-飞书** — 88 分 ｜ 杭州\n\n"
      + "这三个岗位并列最高分。如果你想看某个岗位的具体分数构成，或直接投递，告诉我就行。",
  })],
  ["GET", /^\/api\/admin\/stats$/, () => ADMIN_STATS],
  ["GET", /^\/api\/admin\/users$/, () => ADMIN_USERS],
  ["GET", /^\/api\/admin\/adapters$/, () => ADMIN_ADAPTERS],
];

const server = http.createServer((req, res) => {
  const url = (req.url || "").split("?")[0];
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
  for (const [method, re, handler] of ROUTES) {
    if (req.method === method && re.test(url)) {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(handler()));
      return;
    }
  }
  console.log("MISS", req.method, url);
  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ detail: "mock not found" }));
});

server.listen(8787, "127.0.0.1", () => console.log("mock api on http://127.0.0.1:8787"));
