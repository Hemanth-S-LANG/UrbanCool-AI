"""
Gemini AI recommendation service.
Passes real satellite measurements (LST, NDVI, land cover, scores)
to Gemini and gets a contextual, intelligent green-space recommendation.
"""

import os
from typing import Optional
from dotenv import load_dotenv
from pathlib import Path

load_dotenv(Path(__file__).parent.parent.parent / ".env")

_gemini_client = None
_MODEL = "gemini-1.5-flash"   # free tier, fast


def _get_client():
    global _gemini_client
    if _gemini_client:
        return _gemini_client
    api_key = os.getenv("GEMINI_API_KEY", "")
    if not api_key:
        return None
    try:
        import google.generativeai as genai
        genai.configure(api_key=api_key)
        _gemini_client = genai.GenerativeModel(_MODEL)
        return _gemini_client
    except Exception as e:
        print(f"Gemini init failed: {e}")
        return None


def gemini_recommend(
    lat: float,
    lon: float,
    surface_temp: float,
    ndvi: float,
    ndbi: float,
    ndwi: float,
    land_cover: str,
    suitability_score: float,
    area_name: str,
    season_label: str,
) -> Optional[dict]:
    """
    Ask Gemini to generate a specific, actionable green-space recommendation
    for a grid cell based on its real satellite measurements.
    Returns dict with 'recommendation', 'explanation', 'interventions', 'expected_benefit'
    or None if Gemini is unavailable.
    """
    client = _get_client()
    if not client:
        return None

    # Classify conditions for the prompt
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
    water_presence = "water body nearby" if ndwi > 0.1 else "no significant water body"
    built_up = "heavily built-up surface" if ndbi > 0.2 else "mixed surface"

    prompt = f"""You are an urban climate scientist and green infrastructure expert.

A satellite analysis of a location near {area_name} ({season_label}) shows:

Location: {lat:.4f}°N, {lon:.4f}°E
Land Surface Temperature: {surface_temp:.1f}°C ({heat_level} heat stress)
NDVI (vegetation index): {ndvi:.3f} — {veg_level} vegetation
NDBI (built-up index): {ndbi:.3f} — {built_up}
NDWI (water index): {ndwi:.3f} — {water_presence}
Land cover class: {land_cover}
Green space suitability score: {suitability_score:.0f}/100

Based on these exact satellite measurements, provide a specific, actionable recommendation. Be concise but specific. Do NOT give generic advice.

Respond in this exact JSON format (no markdown, no code blocks, just raw JSON):
{{
  "recommendation": "One clear sentence: what should be done here",
  "explanation": "2-3 sentences explaining WHY based on the specific numbers above",
  "interventions": ["specific action 1", "specific action 2", "specific action 3"],
  "expected_benefit": "Quantified expected outcome e.g. estimated 2-4°C LST reduction"
}}"""

    try:
        response = client.generate_content(
            prompt,
            generation_config={
                "temperature": 0.3,
                "max_output_tokens": 400,
            }
        )
        text = response.text.strip()
        # Strip markdown code fences if present
        if text.startswith("```"):
            text = text.split("```")[1]
            if text.startswith("json"):
                text = text[4:]
        import json
        return json.loads(text.strip())
    except Exception as e:
        print(f"Gemini recommendation failed: {e}")
        return None


def gemini_area_summary(
    area_name: str,
    season_label: str,
    avg_temp: float,
    max_temp: float,
    avg_ndvi: float,
    hotspot_count: int,
    total_grids: int,
    land_cover_distribution: dict,
    top_recommendations: list,
) -> Optional[str]:
    """
    Ask Gemini to write a 3-4 sentence intelligent summary of the entire
    analysed area based on all satellite statistics.
    """
    client = _get_client()
    if not client:
        return None

    lc_summary = ", ".join(
        f"{k}: {v} grids" for k, v in
        sorted(land_cover_distribution.items(), key=lambda x: -x[1])[:4]
    )

    top_actions = "; ".join(
        r.get("action", "") for r in top_recommendations[:3]
    )

    prompt = f"""You are an urban heat island expert writing a brief analysis report.

Satellite analysis of {area_name} ({season_label}):
- Average LST: {avg_temp:.1f}°C, Maximum: {max_temp:.1f}°C
- Average NDVI: {avg_ndvi:.3f}
- Heat hotspots: {hotspot_count} out of {total_grids} grid cells
- Land cover: {lc_summary}
- Top recommended interventions: {top_actions}

Write a 3-4 sentence intelligent analysis summary of this area's urban heat island situation and what should be prioritised. Be specific to these numbers. Do not use bullet points."""

    try:
        response = client.generate_content(
            prompt,
            generation_config={"temperature": 0.4, "max_output_tokens": 200}
        )
        return response.text.strip()
    except Exception as e:
        print(f"Gemini summary failed: {e}")
        return None


def is_gemini_available() -> bool:
    return _get_client() is not None
