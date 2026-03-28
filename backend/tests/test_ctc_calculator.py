"""Test CTC to in-hand salary calculator."""

from app.services.ctc_calculator import calculate_inhand


class TestCTCCalculator:
    def test_basic_calculation(self):
        result = calculate_inhand(15.0, "bangalore")
        assert result["ctc_annual"] == 15_00_000
        assert result["summary"]["in_hand_monthly"] > 0
        assert result["summary"]["in_hand_annual"] > 0
        assert result["summary"]["in_hand_monthly"] < result["ctc_annual"] / 12

    def test_metro_vs_non_metro(self):
        metro = calculate_inhand(15.0, "bangalore")
        non_metro = calculate_inhand(15.0, "jaipur")
        assert metro["is_metro"] is True
        assert non_metro["is_metro"] is False
        # HRA differs by city
        assert metro["breakup"]["hra_monthly"] != non_metro["breakup"]["hra_monthly"]

    def test_new_vs_old_regime(self):
        new_regime = calculate_inhand(15.0, "mumbai", "new")
        old_regime = calculate_inhand(15.0, "mumbai", "old")
        assert new_regime["tax_regime"] == "new"
        assert old_regime["tax_regime"] == "old"
        # Tax differs between regimes
        assert new_regime["deductions"]["income_tax_monthly"] != old_regime["deductions"]["income_tax_monthly"]

    def test_low_ctc(self):
        result = calculate_inhand(3.0, "bangalore")
        assert result["summary"]["in_hand_monthly"] > 0
        assert result["ctc_annual"] == 3_00_000

    def test_high_ctc(self):
        result = calculate_inhand(50.0, "bangalore")
        assert result["summary"]["in_hand_monthly"] > 0
        # In-hand should be roughly 55-75% of CTC
        ratio = result["summary"]["in_hand_annual"] / result["ctc_annual"]
        assert 0.4 < ratio < 0.9

    def test_returns_all_fields(self):
        result = calculate_inhand(10.0, "delhi")
        # Top-level keys
        assert "ctc_annual" in result
        assert "ctc_lpa" in result
        assert "city" in result
        assert "tax_regime" in result
        assert "is_metro" in result
        # Breakup keys
        for key in ("basic_monthly", "hra_monthly", "pf_employer_monthly", "gratuity_monthly"):
            assert key in result["breakup"], f"Missing breakup key: {key}"
        # Deduction keys
        for key in ("pf_employee_monthly", "professional_tax_monthly", "income_tax_monthly"):
            assert key in result["deductions"], f"Missing deduction key: {key}"
        # Summary keys
        for key in ("in_hand_monthly", "in_hand_annual", "effective_tax_rate"):
            assert key in result["summary"], f"Missing summary key: {key}"
