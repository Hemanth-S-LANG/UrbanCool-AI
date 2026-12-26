"""
AI recommendation service using Groq (free tier, no credit card).
Model: llama-3.1-8b-instant — fast, free, 14,400 requests/day.

Why Groq instead of Gemini:
Google AI Studio generates OAuth tokens (AQ. prefix) for some accounts
which are incompatible with the generativeai SDK. Groq has no such issue.

Get a free key at: https://console.groq.com → API Keys → Create API key
Key starts with: gsk_
"""

import os
import json
from typing import Optional
from dotenv import load_dotenv
from pathlib import Path

load_dotenv(Path(__file__).parent.parent.parent / ".env")

_client = None
_MODEL = "llama-3.1-8b-instant"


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
        return _client
    except Exception as e:
        print(f"Groq init failed: {e}")
        return None


def _chat(prompt: str, max_tokens: int = 400) -> Optional[str]:
    client = _get_client()
    if not client:
        return None
    try:
        response = client.chat.completions.create(
            model=_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.3,
            max_tokens=max_tokens,
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        print(f"Groq chat failed: {e}")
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

    prompt = f"""You are an urban climate scientist. Analyze this location and give a specific recommendation.

Location: {lat:.4f}N, {lon:.4f}E near {area_name} ({season_label})
Land Surface Temperature: {surface_temp:.1f}C ({heat_level} heat stress)
NDVI: {ndvi:.3f} ({veg_level} vegetation)
NDBI: {ndbi:.3f} (built-up index)
NDWI: {ndwi:.3f} (water index)
Land cover: {land_cover}
Suitability score: {suitability_score:.0f}/100

Respond ONLY with this JSON (no markdown, no extra text):
{{"recommendation":"one specific action sentence","explanation":"2 sentences why based on the numbers","interventions":["action 1","action 2","action 3"],"expected_benefit":"estimated temperature reduction or benefit"}}"""

    text = _chat(prompt, max_tokens=350)
    if not text:
        return None
    try:
        # Strip markdown fences if present
        if "```" in text:
            text = text.split("```")[1]
            if text.startswith("json"):
                text = text[4:]
        # Find first { ... }
        start = text.find("{")
        end = text.rfind("}") + 1
        if start >= 0 and end > start:
            return json.loads(text[start:end])
    except Exception as e:
        print(f"Groq JSON parse failed: {e} | text: {text[:100]}")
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

    prompt = f"""You are an urban heat island expert. Write a 3-sentence analysis of this city area.

Area: {area_name} ({season_label})
Average LST: {avg_temp:.1f}C, Maximum: {max_temp:.1f}C
Average NDVI: {avg_ndvi:.3f}
Heat hotspots: {hotspot_count} out of {total_grids} grids
Land cover: {lc_summary}
Top interventions recommended: {top_actions}

Write exactly 3 sentences. Be specific to these numbers. No bullet points. No headers."""

    return _chat(prompt, max_tokens=200)


def is_gemini_available() -> bool:
    """Check if Groq AI is configured and working."""
    return _get_client() is not None
