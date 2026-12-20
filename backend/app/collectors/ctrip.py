"""攜程（Trip.com Group）招聘採集器 — job.ctrip.com 官方 API。

- 列表：POST https://job.ctrip.com/api/hrrecruit/getJobAd
  condition.category: 1=社招（402）、2=校招（43）
- 列表即含完整 JD（requirements/duty HTML）→ 描述字段齊全
"""
from __future__ import annotations

import logging
import re

import httpx

from app.collectors.base import JobPosting, register

logger = logging.getLogger(__name__)

COMPANY = "攜程"
BASE = "https://job.ctrip.com/api/hrrecruit/getJobAd"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                  "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Content-Type": "application/json",
    "Referer": "https://job.ctrip.com/",
}


def _strip_html(s: str) -> str:
    s = re.sub(r"<br\s*/?>", "\n", s or "")
    s = re.sub(r"</p>", "\n", s)
    s = re.sub(r"<[^>]+>", "", s)
    return re.sub(r"\n{3,}", "\n\n", s).strip()


@register
class CtripCollector:
    name = "ctrip"

    def collect(self, target: dict) -> list[JobPosting]:
        postings: list[JobPosting] = []
        seen: set[str] = set()
        client = httpx.Client(headers=HEADERS, timeout=30)
        try:
            for cat, tab in ((1, "社會招聘"), (2, "校園招聘")):
                for page in range(1, 30):
                    try:
                        resp = client.post(BASE, json={
                            "condition": {"fromId": [], "keyword": "", "kind": [], "country": [],
                                          "city": [], "bucode": [], "jobFamilyCode": [],
                                          "jobFamilyGroupCode": [], "category": cat},
                            "pager": {"index": str(page), "size": "50"},
                            "head": {"language": "zh_CN", "version": "1"},
                        })
                        resp.raise_for_status()
                        rv = resp.json().get("retValue") or {}
                        items = rv.get("recruitJobAdList") or []
                    except Exception as exc:  # noqa: BLE001
                        logger.warning("ctrip 採集失敗 cat=%s p=%s: %s", cat, page, exc)
                        break
                    if not items:
                        break
                    for it in items:
                        key = str(it.get("jobId") or it.get("id") or "")
                        if not key or key in seen:
                            continue
                        seen.add(key)
                        title = str(it.get("jobTitle") or "").strip()
                        if not title:
                            continue
                        duty = _strip_html(str(it.get("duty") or ""))
                        reqs = _strip_html(str(it.get("requirements") or ""))
                        desc = f"職責：\n{duty}\n\n要求：\n{reqs}".strip()
                        is_intern = "实习" in title or "實習" in title or (it.get("kindName") or "") == "实习"
                        is_campus = cat == 2 or "校招" in title or "管培" in title or is_intern
                        postings.append(JobPosting(
                            source="ctrip",
                            external_id=key,
                            company_name=COMPANY,
                            title=title,
                            apply_url=f"https://job.ctrip.com/#/jobdetail/{it.get('id') or key}",
                            location=str(it.get("cityName") or "") or None,
                            department=str(it.get("jobFamilyGroupName") or it.get("buName") or "") or None,
                            description_text=desc[:8000] or title,
                            posted_at=str(it.get("publishDate") or "") or None,
                            raw={
                                "tab": "實習" if is_intern else tab,
                                "is_campus": is_campus,
                                "is_intern": is_intern,
                                "salary": "",
                                "bu": it.get("buName") or "",
                                "kind": it.get("kindName") or "",
                                "from_id": it.get("fromId") or "",
                            },
                        ))
        finally:
            client.close()
        return postings
