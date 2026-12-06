"""公司信號：行業/規模/地區分類（LLM + 緩存）與公司精細化加權。

地區差異化大中小標準（用戶確認）：
- 香港：≤50 小 / 51-200 中 / >200 大
- 大陸：≤100 小 / 101-1000 中 / >1000 大

規模扣分偏好（默認值，用戶可在投遞設置調整）：
- 大公司 0、中型 -10、小 -20、未知 -10

行業：保險 -10、保險科技/科技/金融 +8；崗位-公司行業一致 +6、不一致 -5。
資方背景（僅香港崗位）：外資 +5、港資/中資 0。
"""
from __future__ import annotations

import logging

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.jsonutil import j, loads_json
from app.core.llm import chat_json

logger = logging.getLogger(__name__)

CLASSIFY_SYSTEM = """你是求職市場分析師。根據公司名與崗位信息，輸出 JSON：
{"company_industry": "tech|finance|insurance|insurtech|other",
 "headcount": 員工人數估算（整數；無法判斷填 null）,
 "region": "hk|cn|other",
 "parent_background": "foreign|hk|mainland|other",
 "job_industry": "tech|finance|insurance|insurtech|other",
 "company_size_note": "一句話說明規模判斷依據"}
規則：
- headcount：根據公開信息（LinkedIn/官網/招聘站/行業認知）估算員工總數，拿不準填 null
- region：公司主要經營地區（香港→hk；中國大陸→cn；其他→other）
- parent_background：資方背景（外資→foreign；港資→hk；中資→mainland；其他/不清楚→other）
- company_industry：傳統保險/經紀行→insurance；保險科技(InsurTech)/數字保險→insurtech；銀行/券商/資管/基金/對沖→finance；軟件/互聯網/IT/數據/AI→tech；其他→other
- job_industry：按崗位標題+職責判斷屬於哪類
- 只輸出 JSON，不要其他文字"""


def size_bucket_for(headcount: int | None, region: str) -> str:
    """地區差異化大中小標準。"""
    if not headcount:
        return "unknown"
    if region == "hk":
        return "small" if headcount <= 50 else ("medium" if headcount <= 200 else "large")
    if region == "cn":
        return "small" if headcount <= 100 else ("medium" if headcount <= 1000 else "large")
    return "small" if headcount <= 100 else ("medium" if headcount <= 1000 else "large")


DEFAULT_SIZE_ADJ = {"large": 0, "medium": -10, "small": -20, "unknown": -10}
INDUSTRY_ADJ = {"insurance": -10, "insurtech": 8, "tech": 8, "finance": 8, "other": 0}
ALIGN_ADJ = {"same": 6, "diff": -5, "unknown": 0}
PARENT_ADJ = {"foreign": 5, "hk": 0, "mainland": 0, "other": 0}


def classify_company(db: Session, company_name: str, job_hint: str) -> dict:
    """公司分類（緩存按公司名）+ 崗位行業判斷（每次計算）。"""
    company_name = (company_name or "").strip()[:200]
    row = db.execute(
        text("SELECT * FROM company_profiles WHERE company_name=:n"),
        {"n": company_name},
    ).mappings().first()
    if not row or not row.get("industry"):
        try:
            out = chat_json(CLASSIFY_SYSTEM, f"公司名：{company_name}\n崗位：{job_hint[:600]}", max_tokens=300)
        except Exception:  # noqa: BLE001
            logger.exception("公司分類失敗 %s", company_name)
            out = {}
        industry = str(out.get("company_industry") or "other")
        region = str(out.get("region") or "hk")
        headcount = out.get("headcount")
        try:
            headcount = int(headcount) if headcount is not None else None
        except (TypeError, ValueError):
            headcount = None
        size = size_bucket_for(headcount, region)
        parent = str(out.get("parent_background") or "other")
        db.execute(
            text(
                "INSERT INTO company_profiles (company_name, industry, size_bucket, region, extra) "
                "VALUES (:n, :i, :s, :r, CAST(:e AS jsonb)) "
                "ON CONFLICT (company_name) DO UPDATE SET industry=EXCLUDED.industry, "
                "size_bucket=EXCLUDED.size_bucket, region=EXCLUDED.region, extra=EXCLUDED.extra, updated_at=now()"
            ),
            {"n": company_name, "i": industry, "s": size, "r": region,
             "e": j({"size_note": str(out.get("company_size_note") or ""),
                     "headcount": headcount, "parent_background": parent})},
        )
        db.commit()
        return {
            "company_industry": industry,
            "size_bucket": size,
            "region": region,
            "parent_background": parent,
            "job_industry": str(out.get("job_industry") or "other"),
        }
    extra = loads_json(row.get("extra")) if isinstance(row.get("extra"), str) else (row.get("extra") or {})
    # 崗位行業每次重新判斷（與具體崗位相關）
    job_industry = "other"
    try:
        out2 = chat_json(CLASSIFY_SYSTEM, f"公司名：{company_name}\n崗位：{job_hint[:600]}", max_tokens=200)
        job_industry = str(out2.get("job_industry") or "other")
    except Exception:  # noqa: BLE001
        pass
    return {
        "company_industry": row["industry"],
        "size_bucket": row["size_bucket"],
        "region": row.get("region") or "hk",
        "parent_background": (extra or {}).get("parent_background") or "other",
        "job_industry": job_industry,
    }


def hk_adjust(sig: dict, size_adj_map: dict | None = None) -> tuple[int, dict]:
    """公司精細化加權（地區差異標準 + 用戶可調規模扣分）。返回 (調整分, 明細)。"""
    size_map = size_adj_map or DEFAULT_SIZE_ADJ
    size_adj = size_map.get(sig.get("size_bucket") or "unknown", size_map.get("unknown", 0))
    industry_adj = INDUSTRY_ADJ.get(sig.get("company_industry") or "other", 0)
    ci = sig.get("company_industry") or "other"
    ji = sig.get("job_industry") or "other"
    align = "same" if ci != "other" and ci == ji else ("diff" if ci != "other" and ji != "other" else "unknown")
    align_adj = ALIGN_ADJ[align]
    parent_adj = 0
    if (sig.get("region") or "hk") == "hk":
        parent_adj = PARENT_ADJ.get(sig.get("parent_background") or "other", 0)
    detail = {
        "company_industry": ci,
        "size_bucket": sig.get("size_bucket") or "unknown",
        "region": sig.get("region") or "hk",
        "parent_background": sig.get("parent_background") or "other",
        "job_industry": ji,
        "size_adjust": size_adj,
        "industry_adjust": industry_adj,
        "align_adjust": align_adj,
        "parent_adjust": parent_adj,
        "hk_adjust_total": size_adj + industry_adj + align_adj + parent_adj,
    }
    return size_adj + industry_adj + align_adj + parent_adj, detail
