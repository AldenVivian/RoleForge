from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP

# HRA exemption: 50% of basic for metro cities, 40% for non-metro
METRO_CITIES = {
    "mumbai", "delhi", "delhi ncr", "kolkata", "chennai",
    "bangalore", "bengaluru", "hyderabad", "pune",
}

# New tax regime slabs (FY 2024-25 onwards)
# Each tuple: (slab_limit or None for unlimited, tax_rate)
NEW_TAX_SLABS: list[tuple[Decimal | None, Decimal]] = [
    (Decimal("300000"), Decimal("0")),
    (Decimal("400000"), Decimal("0.05")),
    (Decimal("400000"), Decimal("0.10")),
    (Decimal("400000"), Decimal("0.15")),
    (Decimal("400000"), Decimal("0.20")),
    (None, Decimal("0.30")),  # above 19L
]

# Old tax regime slabs
OLD_TAX_SLABS: list[tuple[Decimal | None, Decimal]] = [
    (Decimal("250000"), Decimal("0")),
    (Decimal("250000"), Decimal("0.05")),
    (Decimal("500000"), Decimal("0.20")),
    (None, Decimal("0.30")),  # above 10L
]

# Standard deduction under new regime
NEW_REGIME_STANDARD_DEDUCTION = Decimal("75000")
OLD_REGIME_STANDARD_DEDUCTION = Decimal("50000")

# PF caps
PF_RATE = Decimal("0.12")
PF_BASIC_CAP = Decimal("15000")  # monthly cap for employer PF contribution

# Professional tax (approximate, varies by state)
PROFESSIONAL_TAX_MONTHLY = Decimal("200")

# Gratuity rate
GRATUITY_RATE = Decimal("0.0481")  # 4.81% of basic

# Cess on income tax
CESS_RATE = Decimal("0.04")


def _round(val: Decimal) -> Decimal:
    return val.quantize(Decimal("1"), rounding=ROUND_HALF_UP)


def _compute_tax(taxable_income: Decimal, slabs: list[tuple[Decimal | None, Decimal]]) -> Decimal:
    """Compute income tax for given slab structure."""
    tax = Decimal("0")
    remaining = max(taxable_income, Decimal("0"))

    for slab_limit, rate in slabs:
        if slab_limit is None:
            # Unlimited final slab
            tax += remaining * rate
            remaining = Decimal("0")
            break
        chunk = min(remaining, slab_limit)
        tax += chunk * rate
        remaining -= chunk
        if remaining <= Decimal("0"):
            break

    # If remaining still > 0 (shouldn't happen with unlimited last slab)
    if remaining > 0:
        tax += remaining * Decimal("0.30")

    # Add 4% health and education cess
    tax += tax * CESS_RATE
    return _round(tax)


def calculate_inhand(ctc_lpa: float, city: str, tax_regime: str = "new") -> dict:
    """
    Convert CTC (Cost to Company) to estimated monthly in-hand salary.

    Args:
        ctc_lpa: Annual CTC in Lakhs Per Annum.
        city: City name (for HRA calculation).
        tax_regime: "new" or "old" tax regime.

    Returns:
        Dict with complete breakup (annual and monthly figures).
    """
    ctc_annual = Decimal(str(ctc_lpa)) * Decimal("100000")
    is_metro = city.lower().strip() in METRO_CITIES

    # --- CTC breakdown ---
    basic_annual = _round(ctc_annual * Decimal("0.40"))
    basic_monthly = _round(basic_annual / 12)

    hra_percent = Decimal("0.50") if is_metro else Decimal("0.40")
    hra_annual = _round(basic_annual * hra_percent)
    hra_monthly = _round(hra_annual / 12)

    # Employer PF: 12% of basic, capped at ₹1,800/month if basic > ₹15,000
    if basic_monthly > PF_BASIC_CAP:
        pf_employer_monthly = _round(PF_BASIC_CAP * PF_RATE)
    else:
        pf_employer_monthly = _round(basic_monthly * PF_RATE)
    pf_employer_annual = pf_employer_monthly * 12

    # Gratuity: 4.81% of basic
    gratuity_annual = _round(basic_annual * GRATUITY_RATE)
    gratuity_monthly = _round(gratuity_annual / 12)

    # Special allowance = CTC - Basic - HRA - Employer PF - Gratuity
    special_allowance_annual = ctc_annual - basic_annual - hra_annual - pf_employer_annual - gratuity_annual
    special_allowance_monthly = _round(special_allowance_annual / 12)

    # --- Deductions ---
    # Employee PF (same as employer PF)
    pf_employee_monthly = pf_employer_monthly
    pf_employee_annual = pf_employer_annual

    # Professional tax
    professional_tax_annual = PROFESSIONAL_TAX_MONTHLY * 12

    # Gross salary for tax computation = CTC - Employer PF - Gratuity
    gross_salary = ctc_annual - pf_employer_annual - gratuity_annual

    # Taxable income
    if tax_regime == "new":
        standard_deduction = NEW_REGIME_STANDARD_DEDUCTION
        taxable_income = gross_salary - standard_deduction
        income_tax_annual = _compute_tax(taxable_income, NEW_TAX_SLABS)
    else:
        standard_deduction = OLD_REGIME_STANDARD_DEDUCTION
        # Old regime allows HRA exemption + 80C deductions (simplified estimate)
        section_80c = min(pf_employee_annual, Decimal("150000"))
        taxable_income = gross_salary - standard_deduction - hra_annual - section_80c
        income_tax_annual = _compute_tax(taxable_income, OLD_TAX_SLABS)

    income_tax_monthly = _round(income_tax_annual / 12)

    # --- In-hand calculation ---
    total_deductions_monthly = pf_employee_monthly + PROFESSIONAL_TAX_MONTHLY + income_tax_monthly
    gross_monthly = _round(gross_salary / 12)
    in_hand_monthly = gross_monthly - total_deductions_monthly
    in_hand_annual = in_hand_monthly * 12

    effective_tax_rate = Decimal("0")
    if gross_salary > 0:
        effective_tax_rate = _round(income_tax_annual * 100 / gross_salary)

    return {
        "ctc_annual": int(ctc_annual),
        "ctc_lpa": float(ctc_lpa),
        "city": city,
        "tax_regime": tax_regime,
        "is_metro": is_metro,
        "breakup": {
            "basic_monthly": int(basic_monthly),
            "basic_annual": int(basic_annual),
            "hra_monthly": int(hra_monthly),
            "hra_annual": int(hra_annual),
            "special_allowance_monthly": int(special_allowance_monthly),
            "special_allowance_annual": int(special_allowance_annual),
            "pf_employer_monthly": int(pf_employer_monthly),
            "pf_employer_annual": int(pf_employer_annual),
            "gratuity_monthly": int(gratuity_monthly),
            "gratuity_annual": int(gratuity_annual),
        },
        "deductions": {
            "pf_employee_monthly": int(pf_employee_monthly),
            "pf_employee_annual": int(pf_employee_annual),
            "professional_tax_monthly": int(PROFESSIONAL_TAX_MONTHLY),
            "professional_tax_annual": int(professional_tax_annual),
            "income_tax_monthly": int(income_tax_monthly),
            "income_tax_annual": int(income_tax_annual),
        },
        "summary": {
            "gross_monthly": int(gross_monthly),
            "in_hand_monthly": int(in_hand_monthly),
            "in_hand_annual": int(in_hand_annual),
            "effective_tax_rate": float(effective_tax_rate),
        },
    }
