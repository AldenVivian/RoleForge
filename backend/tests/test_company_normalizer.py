"""Test company name normalization."""

from app.services.company_normalizer import normalize


class TestCompanyNormalizer:
    def test_lowercase(self):
        assert normalize("Google") == normalize("google")

    def test_strip_pvt_ltd(self):
        result = normalize("Infosys Pvt Ltd")
        assert "pvt" not in result
        assert "ltd" not in result

    def test_strip_private_limited(self):
        result = normalize("Wipro Private Limited")
        assert "private" not in result
        assert "limited" not in result

    def test_known_alias_hcl(self):
        # "HCL Technologies" maps to its alias "hcl technologies"
        assert normalize("HCL Technologies") == "hcl technologies"
        assert normalize("HCL Tech") == "hcl technologies"
        assert normalize("HCL") == "hcl technologies"

    def test_known_alias_tcs(self):
        assert normalize("TCS") == normalize("Tata Consultancy Services")

    def test_known_alias_infy(self):
        assert normalize("Infy") == normalize("Infosys")

    def test_strip_india_suffix(self):
        result = normalize("Google India")
        google_result = normalize("Google")
        assert result == google_result

    def test_whitespace_collapse(self):
        assert normalize("  Google  ") == normalize("Google")

    def test_empty_string(self):
        result = normalize("")
        assert result == ""

    def test_already_normalized(self):
        result = normalize("google")
        assert normalize(result) == result
