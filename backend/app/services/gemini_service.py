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

_client = None
_MODEL = "openai/gpt-oss-120b"


def _get_client():
    global _client
    if _client:
        return _client
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        return None
    try:
        from groq import Groq
        _client = Groq(api_key=api_key)
        print(f"Groq AI ready — model: {_MODEL}")
        return _client
    except Exception as e:
        print(f"Groq init failed: {e}")
        return None


def _chat(prompt: str, max_tokens: int = 500) -> Optional[str]:
    client = _get_client()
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


def _extract_json(text: str) -> Optional[dict]:
    """Robustly extract first JSON object from model output."""
    if not text:
        return None
    # Strip markdown code fences
    text = re.sub(r"```(?:json)?", "", text).strip()
    # Find first { ... } block
    start = text.find("{")
    if start == -1:
        return None
    # Find matching closing brace
    depth = 0
    for i, ch in enumerate(text[start:], start):
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                try:
                    return json.loads(text[start:i + 1])
                except json.JSONDecodeError:
                    break
    return None


def gemini_recommend(
    lat: float, lon: float,
    surface_temp: float, ndvi: float,
    ndbi: float, ndwi: float,
    land_cover: str, suitability_score: float,
    area_name: str, season_label: str,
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

    prompt = f"""You are an urban climate scientist and green infrastructure expert.

Satellite measurements for a location near {area_name} ({season_label}):
- Coordinates: {lat:.4f}N, {lon:.4f}E
- Land Surface Temperature: {surface_temp:.1f}C ({heat_level} heat stress)
- NDVI (vegetation index): {ndvi:.3f} — {veg_level} vegetation
- NDBI (built-up index): {ndbi:.3f}
- NDWI (water index): {ndwi:.3f}
- Land cover type: {land_cover}
- Green space suitability score: {suitability_score:.0f}/100

Based on these exact measurements, provide a specific actionable recommendation.
Reply ONLY with this JSON object, no explanation outside the JSON:

{{
  "recommendation": "one clear sentence about what to do here",
  "explanation": "2-3 sentences explaining why based on the specific numbers",
  "interventions": ["specific action 1", "specific action 2", "specific action 3"],
  "expected_benefit": "quantified expected outcome e.g. estimated 2-4 degrees C LST reduction"
}}"""

    text = _chat(prompt, max_tokens=400)
    if not text:
        return None
    result = _extract_json(text)
    if result:
        return result
    print(f"Groq JSON parse failed. Raw: {text[:150]}")
    return None


def gemini_area_summary(
    area_name: str, season_label: str,
    avg_temp: float, max_temp: float,
    avg_ndvi: float, hotspot_count: int,
    total_grids: int, land_cover_distribution: dict,
    top_recommendations: list,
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

    return _chat(prompt, max_tokens=200)


def is_gemini_available() -> bool:
    return _get_client() is not None
