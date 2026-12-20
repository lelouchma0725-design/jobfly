"""米哈遊（miHoYo）招聘採集器 — ats.openout.mihoyo.com 公開列表 API。

- 列表：POST https://ats.openout.mihoyo.com/ats-portal/v1/job/list
  body: {"pageNo":N,"pageSize":50,"channelDetailIds":[1],"hireType":0|1}
  hireType: 0=社招（666）、1=校招/實習（200）
- 詳情接口需登錄（code=-3），列表無 JD 全文 → 描述用職位名+職能類別；
  高貼合崗位由 RPA/Playwright 補詳情。
"""
from __future__ import annotations

import logging

import httpx

from app.collectors.base import JobPosting, register

logger = logging.getLogger(__name__)

COMPANY = "米哈遊"
BASE = "https://ats.openout.mihoyo.com/ats-portal/v1/job/list"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                  "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Accept": "application/json",
    "Content-Type": "application/json",
    "Referer": "https://jobs.mihoyo.com/",
    "Origin": "https://jobs.mihoyo.com",
}


@register
class MihoyoCollector:
    name = "mihoyo"

    def collect(self, target: dict) -> list[JobPosting]:
        postings: list[JobPosting] = []
        seen: set[str] = set()
        client = httpx.Client(headers=HEADERS, timeout=25)
        try:
            for hire_type, tab in ((0, "社會招聘"), (1, "校園招聘")):
                for page_no in range(1, 30):
                    try:
                        resp = client.post(BASE, json={
                            "pageNo": page_no, "pageSize": 50,
                            "channelDetailIds": [1], "hireType": hire_type,
                        })
                        resp.raise_for_status()
                        data = (resp.json().get("data") or {})
                        items = data.get("list") or []
                    except Exception as exc:  # noqa: BLE001
                        logger.warning("mihoyo 採集失敗 hire=%s p=%s: %s", hire_type, page_no, exc)
                        break
                    if not items:
                        break
                    for it in items:
                        key = str(it.get("id") or "")
                        if not key or key in seen:
                            continue
                        seen.add(key)
                        title = str(it.get("title") or "").strip()
                        if not title:
                            continue
                        locs = [a.get("addressDetail") for a in (it.get("addressDetailList") or []) if a.get("addressDetail")]
                        nature = str(it.get("jobNature") or "")
                        if "第三方" in nature:
                            continue  # 第三方編制不採（用戶不接受）
                        is_campus = hire_type == 1 or "实习" in title or "實習" in title or "校招" in title
                        is_intern = "实习" in title or "實習" in title or nature == "实习"
                        desc = f"{title}｜職能：{it.get('competencyType') or ''}｜性質：{nature}｜項目：{it.get('objectName') or ''}"
                        postings.append(JobPosting(
                            source="mihoyo",
                            external_id=key,
                            company_name=COMPANY,
                            title=title,
                            apply_url=f"https://jobs.mihoyo.com/#/position/detail?id={key}",
                            location="、".join(locs) or None,
                            department=str(it.get("competencyType") or "") or None,
                            description_text=desc,
                            posted_at=None,
                            raw={
                                "tab": tab if hire_type == 0 else ("實習" if is_intern else "校園招聘"),
                                "is_campus": is_campus,
                                "is_intern": is_intern,
                                "salary": "",
                                "job_nature": nature,
                                "competency": it.get("competencyType") or "",
                            },
                        ))
        finally:
            client.close()
        return postings
