from typing import Any


EXAM_MODULES: list[dict[str, Any]] = [
    {
        "id": "part1_2_audio",
        "title": "Part 1–2: Audio",
        "short_title": "Part 1–2 Audio",
        "skill": "listening",
        "exam_type": "TOEIC",
        "est_minutes": 12,
        "featured_active": True,
    },
    {
        "id": "part5_grammar",
        "title": "Part 5: Grammar",
        "short_title": "Part 5 Sprint",
        "skill": "grammar",
        "exam_type": "TOEIC",
        "est_minutes": 8,
        "featured_active": True,
    },
    {
        "id": "part7_passages",
        "title": "Part 7: Passages",
        "short_title": "Part 7 Text",
        "skill": "reading",
        "exam_type": "TOEIC",
        "est_minutes": 20,
        "featured_active": False,
    },
    {
        "id": "exit_essay",
        "title": "Exit Essay Drill",
        "short_title": "Exit Essay",
        "skill": "writing",
        "exam_type": "EXIT_EXAM",
        "est_minutes": 15,
        "featured_active": False,
    },
    {
        "id": "part3_4_talks",
        "title": "Part 3–4: Talks",
        "short_title": "Part 3–4 Talks",
        "skill": "listening",
        "exam_type": "TOEIC",
        "est_minutes": 14,
        "featured_active": False,
    },
    {
        "id": "error_spotting",
        "title": "Error Spotting",
        "short_title": "Error Spotting",
        "skill": "grammar",
        "exam_type": "EXIT_EXAM",
        "est_minutes": 10,
        "featured_active": False,
    },
]


def calculate_combo_multiplier(combo_after_correct: int) -> int:
    if combo_after_correct >= 4:
        return 3
    if combo_after_correct >= 2:
        return 2
    return 1


def calculate_xp_award(is_correct: bool, combo_after: int, is_boss_quest: bool = False) -> int:
    if not is_correct:
        return 0
    base = 20 if is_boss_quest else 15
    mult = calculate_combo_multiplier(combo_after)
    return base * mult


def xp_to_level(xp: int) -> int:
    return max(1, 1 + (xp // 350))


def compute_skill_analytics(user_answers: list[dict[str, Any]]) -> dict[str, Any]:
    skills = ["listening", "reading", "grammar", "writing"]
    default_baselines = {
        "listening": (18, 22),  # ~82%
        "reading": (16, 21),    # ~76%
        "grammar": (15, 22),    # ~68%
        "writing": (11, 19),    # ~58%
    }

    skill_counts: dict[str, list[int]] = {s: [0, 0] for s in skills}
    subcat_errors: dict[str, dict[str, Any]] = {}

    for ans in user_answers:
        sk = ans.get("skill", "grammar")
        if sk in skill_counts:
            skill_counts[sk][1] += 1
            if ans.get("is_correct"):
                skill_counts[sk][0] += 1

        sub = ans.get("sub_category") or sk.title()
        entry = subcat_errors.setdefault(
            sub, {"sub_category": sub, "skill": sk, "correct": 0, "total": 0}
        )
        entry["total"] += 1
        if ans.get("is_correct"):
            entry["correct"] += 1

    mastery: dict[str, int] = {}
    for sk in skills:
        corr, tot = skill_counts[sk]
        if tot == 0:
            b_corr, b_tot = default_baselines[sk]
            mastery[sk] = round((b_corr / b_tot) * 100)
        else:
            mastery[sk] = round((corr / tot) * 100)

    # Identify weakest skill & weakest sub_category
    weakest_skill = min(skills, key=lambda s: mastery[s])
    weakest_pct = mastery[weakest_skill]

    weakest_label = {
        "listening": "Part 2–3 Audio",
        "reading": "Part 7 Inference",
        "grammar": "Subjunctive & Tense",
        "writing": "Writing & Clauses",
    }[weakest_skill]

    if subcat_errors:
        candidates = [v for v in subcat_errors.values() if v["total"] >= 2]
        if candidates:
            worst_sub = min(candidates, key=lambda v: v["correct"] / v["total"])
            weakest_label = worst_sub["sub_category"]
            weakest_skill = worst_sub["skill"]
            weakest_pct = round((worst_sub["correct"] / worst_sub["total"]) * 100)

    # Estimate TOEIC Score (10 - 990, quantized by 5)
    weighted_toeic_ratio = (
        mastery["listening"] * 0.42
        + mastery["reading"] * 0.38
        + mastery["grammar"] * 0.20
    ) / 100.0
    raw_toeic = int(round((250 + weighted_toeic_ratio * 695) / 5.0) * 5)
    estimated_toeic = max(300, min(990, raw_toeic))

    # University Exit Exam B2 readiness %
    exit_readiness = round(
        mastery["reading"] * 0.25
        + mastery["grammar"] * 0.30
        + mastery["writing"] * 0.25
        + mastery["listening"] * 0.20
    )
    exit_readiness = max(35, min(99, exit_readiness))

    return {
        "skill_mastery": mastery,
        "weakest": {
            "skill": weakest_skill,
            "label": weakest_label,
            "accuracy": weakest_pct,
        },
        "estimated_toeic": estimated_toeic,
        "toeic_delta": 45,
        "exit_readiness": exit_readiness,
        "exit_threshold": 70,
        "ready_to_pass": exit_readiness >= 70,
    }
