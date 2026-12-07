"""國聘平台（iguopin.com）採集器。

接口（2026-10 抓包實測）：
- 列表：POST gp-api.iguopin.com/api/jobs/v1/recom-job
  body: {"search":{"page":1,"page_size":50,"district":["000000.110000",...]},
         "recom":{"update_time":true,"company_nature":true,"hot_job":true}}
- district 編碼：110000=北京、310000=上海、810000=香港
- 響應 data.list[]：job_id/job_name/company_name/recruitment_type_cn/
  min_wage/max_wage/wage_unit_cn/is_negotiable/district_list/contents 等

篩選策略（用戶要求）：
- 只採北京/上海/香港
- 薪資：非面議 且 max_wage >= 15000（元/月）
- 優先校園招聘；社會招聘暫緩（SOCIAL_ENABLED=False 時跳過）
"""
from __future__ import annotations

import logging
import time

import httpx

from app.collectors.base import JobPosting, register

logger = logging.getLogger(__name__)

BASE = "https://gp-api.iguopin.com"
SITE = "https://www.iguopin.com"
COMPANY = "國聘"

DISTRICTS = ["000000.110000", "000000.310000", "000000.810000"]  # 北京/上海/香港
SOCIAL_ENABLED = True  # 已開啟社招（用戶要求：校園+社招都採）
RECRUIT_TYPES = ["1161T1j6", "115amZVP"]  # 校園招聘 / 社會招聘
MIN_WAGE = 15000  # 元/月

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                  "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Content-Type": "application/json",
    "Accept": "application/json",
}


def _district_text(d: list | None) -> str:
    if not d:
        return ""
    parts = []
    for x in d:
        if isinstance(x, dict):
            parts.append(str(x.get("area_cn") or x.get("name") or x.get("district_name") or ""))
        else:
            parts.append(str(x))
    return "、".join(p for p in parts if p)


@register
class IguopinCollector:
    name = "iguopin"

    def collect(self, target: dict, recruit_types: list[str] | None = None) -> list[JobPosting]:
        rt = recruit_types or list(RECRUIT_TYPES)
        postings: list[JobPosting] = []
        seen: set[str] = set()
        consecutive_empty = 0
        client = httpx.Client(headers=HEADERS, timeout=30)
        # 斷點續採：每日輪流深採（記錄上次頁碼，翻滿 60 頁後重置）
        from sqlalchemy import text as _text

        from app.db import SessionLocal as _SL

        start_page = 1
        _s = _SL()
        try:
            _cur = _s.execute(_text("SELECT cursor FROM collector_cursors WHERE source='iguopin'")).first()
            if _cur:
                start_page = max(1, int((_cur[0] or {}).get("page", 1)))
        except Exception:  # noqa: BLE001
            pass
        finally:
            _s.close()
        last_ok_page = start_page - 1
        try:
            for page in range(start_page, 60):
                try:
                    items = []
                    for attempt in range(3):  # API 偶發空響應 → 重試
                        resp = client.post(
                            f"{BASE}/api/jobs/v1/recom-job",
                            json={"search": {"page": page, "page_size": 20,
                                             "district": DISTRICTS,
                                             "min_wage": MIN_WAGE,
                                             "recruitment_type": rt},
                                  "recom": {"update_time": True,
                                            "company_nature": True,
                                            "hot_job": True}},
                        )
                        resp.raise_for_status()
                        data = resp.json().get("data") or {}
                        items = data.get("list") or []
                        if items:
                            break
                        time.sleep(1.2 * (attempt + 1))
                except Exception as exc:  # noqa: BLE001
                    logger.warning("iguopin 採集失敗 p=%s: %s（跳過繼續）", page, exc)
                    time.sleep(2.0)
                    continue
                if not items:
                    consecutive_empty += 1
                    if consecutive_empty >= 3:
                        last_ok_page = page  # 斷點推進到當前頁（限流時讓位，下輪續採）
                        break
                    time.sleep(6.0)  # 冷卻後繼續下一頁
                    continue
                consecutive_empty = 0
                last_ok_page = page
                for it in items:
                    key = str(it.get("job_id") or "")
                    if not key or key in seen:
                        continue
                    seen.add(key)
                    rec_cn = str(it.get("recruitment_type_cn") or "")
                    is_campus = "校" in rec_cn
                    if not is_campus and not SOCIAL_ENABLED:
                        continue  # 社會招聘暫緩
                    # 薪資過濾：面議排除；max_wage >= 15K
                    try:
                        min_w = float(it.get("min_wage") or 0)
                        max_w = float(it.get("max_wage") or 0)
                    except (TypeError, ValueError):
                        min_w = max_w = 0.0
                    negotiable = bool(it.get("is_negotiable"))
                    if negotiable or max_w < MIN_WAGE:
                        continue
                    loc = _district_text(it.get("district_list"))
                    desc = str(it.get("contents") or "")[:6000]
                    postings.append(JobPosting(
                        source="iguopin",
                        external_id=key,
                        company_name=str(it.get("company_name") or COMPANY),
                        title=str(it.get("job_name") or "").strip(),
                        apply_url=f"{SITE}/job/detail?id={key}",
                        location=loc or None,
                        department=str(it.get("department_cn") or "") or None,
                        description_text=desc,
                        posted_at=str(it.get("start_time") or "") or None,
                        raw={
                            "tab": rec_cn,
                            "is_campus": is_campus,
                            "is_intern": "實習" in str(it.get("job_name") or ""),
                            "min_wage": min_w, "max_wage": max_w,
                            "wage_unit": it.get("wage_unit_cn"),
                            "education": it.get("education_cn"),
                            "experience": it.get("experience_cn"),
                            **it,
                        },
                    ))
                time.sleep(8.0)  # 頁間節流（實測 8 秒間隔可完整翻完 39 頁）
                if page % 5 == 0:
                    time.sleep(90)  # 每 5 頁長冷卻（實測可行）
                if len(items) < 20:
                    break
        finally:
            client.close()
            # 保存斷點：下一輪從最後嘗試頁 +1 繼續；到達 59 頁視為一輪完成，重置
            try:
                next_page = 1 if last_ok_page >= 58 else last_ok_page + 1
                _s = _SL()
                _s.execute(
                    _text(
                        "INSERT INTO collector_cursors (source, cursor) VALUES ('iguopin', CAST(:c AS jsonb)) "
                        "ON CONFLICT (source) DO UPDATE SET cursor=EXCLUDED.cursor, updated_at=now()"
                    ),
                    {"c": f'{{"page": {next_page}}}'},
                )
                _s.commit()
                _s.close()
            except Exception:  # noqa: BLE001
                pass
        return postings
