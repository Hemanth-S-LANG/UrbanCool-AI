"""
AI recommendation service using Groq (free tier, no credit card).
Model: openai/gpt-oss-120b
Free tier: 30 requests/minute, 14,400 requests/day.
Get a free key at: https://console.groq.com -> API Keys -> Create API key
"""

import os
import json
import re
from typing import Optional
from dotenv import load_dotenv
from pathlib import Path

load_dotenv(Path(__file__).parent.parent.parent / ".env")

_MODEL = "openai/gpt-oss-120b"

# Server-level cached client (used when no per-request key is supplied)
_server_client = None


def _get_client(api_key: str = ""):
    """
    Return a Groq client.
    - If a per-request api_key is provided, create a fresh client for it.
    - Otherwise fall back to the server-level key from .env.
    """
    global _server_client

    # Per-request key takes priority (user's own key)
    key = api_key.strip() if api_key else os.getenv("GROQ_API_KEY", "").strip()
    if not key:
        return None

    # If using the server key, cache the client
    is_server_key = (key == os.getenv("GROQ_API_KEY", "").strip())
    if is_server_key and _server_client:
        return _server_client

    try:
        from groq import Groq
        client = Groq(api_key=key)
        if is_server_key:
            _server_client = client
        return client
    except Exception as e:
        print(f"Groq init failed: {e}")
        return None


def _chat(prompt: str, max_tokens: int = 500, api_key: str = "") -> Optional[str]:
    client = _get_client(api_key)
    if not client:
        return None
    try:
        response = client.chat.completions.create(
            model=_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2,
            max_tokens=max_tokens,
        )
        content = response.choices[0].message.content
        return content.strip() if content else None
    except Exception as e:
        print(f"Groq chat failed: {e}")
        return None


def _sanitize(text: str) -> str:
    """Replace Unicode whitespace variants and smart punctuation with ASCII equivalents."""
    replacements = {
        '\u202f': ' ',   # narrow no-break space
        '\u00a0': ' ',   # no-break space
        '\u2011': '-',   # non-breaking hyphen
        '\u2013': '-',   # en dash
        '\u2014': '-',   # em dash
        '\u2018': "'",   # left single quote
        '\u2019': "'",   # right single quote
        '\u201c': '"',   # left double quote
        '\u201d': '"',   # right double quote
        '\u2026': '...', # ellipsis
    }
    for bad, good in replacements.items():
        text = text.replace(bad, good)
    return text


def _extract_json(text: str) -> Optional[dict]:
    """Robustly extract first JSON object from model output."""
    if not text:
        return None
    text = _sanitize(text)
    # Strip markdown code fences
    text = re.sub(r"```(?:json)?", "", text).strip()
    # Find outermost { ... } using rfind for the last }
    start = text.find("{")
    end = text.rfind("}") + 1
    if start == -1 or end <= start:
        return None
    try:
        return json.loads(text[start:end])
    except json.JSONDecodeError as e:
        # Try fixing common issues: trailing commas
        snippet = text[start:end]
        snippet = re.sub(r",\s*}", "}", snippet)
        snippet = re.sub(r",\s*]", "]", snippet)
        try:
            return json.loads(snippet)
        except Exception:
            return None


def gemini_recommend(
    lat: float, lon: float,
    surface_temp: float, ndvi: float,
    ndbi: float, ndwi: float,
    land_cover: str, suitability_score: float,
    area_name: str, season_label: str,
    api_key: str = "",
) -> Optional[dict]:
    """
    Generate a specific, data-driven green-space recommendation
    for one grid cell using its real satellite measurements.
    """
    heat_level = (
        "extreme" if surface_temp >= 42 else
        "high" if surface_temp >= 38 else
        "moderate" if surface_temp >= 34 else "low"
    )
    veg_level = (
        "critically absent" if ndvi < 0.05 else
        "very sparse" if ndvi < 0.15 else
        "sparse" if ndvi < 0.3 else
        "moderate" if ndvi < 0.5 else "good"
    )

    prompt = f"""Reply ONLY with this JSON object, no extra text before or after it:
{{"recommendation":"string","explanation":"string","interventions":["string","string","string"],"expected_benefit":"string"}}

Context for the values — Location near {area_name} ({season_label}):
LST {surface_temp:.1f}C ({heat_level} heat), NDVI {ndvi:.3f} ({veg_level} vegetation), NDBI {ndbi:.3f}, land cover: {land_cover}, suitability score: {suitability_score:.0f}/100. Coordinates: {lat:.4f}N {lon:.4f}E."""

    text = _chat(prompt, max_tokens=600, api_key=api_key)
    if not text:
        return None
    result = _extract_json(text)
    if result:
        return result
    # Safe debug print for Windows terminal
    safe_text = text[:150].encode('ascii', errors='replace').decode() if text else ''
    print(f"Groq JSON parse failed. Raw: {safe_text}")
    return None


def gemini_area_summary(
    area_name: str, season_label: str,
    avg_temp: float, max_temp: float,
    avg_ndvi: float, hotspot_count: int,
    total_grids: int, land_cover_distribution: dict,
    top_recommendations: list,
    api_key: str = "",
) -> Optional[str]:
    """
    Write a 3-sentence intelligent summary of the entire analysed area.
    """
    lc_summary = ", ".join(
        f"{k}: {v} grids"
        for k, v in sorted(land_cover_distribution.items(), key=lambda x: -x[1])[:4]
    )
    top_actions = "; ".join(
        str(r.get("action", r.get("recommendation", "")))
        for r in top_recommendations[:3]
    )

    prompt = f"""You are an urban heat island expert writing a brief analysis.

Satellite data for {area_name} ({season_label}):
- Average LST: {avg_temp:.1f}C, Maximum LST: {max_temp:.1f}C
- Average NDVI: {avg_ndvi:.3f}
- Heat hotspots: {hotspot_count} out of {total_grids} grid cells
- Land cover breakdown: {lc_summary}
- Top recommended interventions: {top_actions}

Write exactly 3 sentences analyzing this area's urban heat island situation and what should be prioritised. Be specific to these numbers. No bullet points, no headers, no JSON."""

    return _chat(prompt, max_tokens=300, api_key=api_key)


def is_gemini_available(api_key: str = "") -> bool:
    return _get_client(api_key) is not None
