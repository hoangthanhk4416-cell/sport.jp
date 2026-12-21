"""Compare the published shirt choices with their actual cart prices."""
import json
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class PriceChoices(HTMLParser):
    def __init__(self, page):
        super().__init__()
        self.choices = {}
        self.feed(page)

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        if tag == "button" and "data-set-type" in data:
            self.choices[data["data-set-type"]] = data


class StorefrontPrices(unittest.TestCase):
    def test_public_prices(self):
        home = (ROOT / "index.html").read_text(encoding="utf-8")
        data = re.search(r"<script>window\.SITE_DATA\s*=\s*(\{.*?\});</script>", home, re.S)
        products = json.loads(data[1])["products"]
        checked = set()
        for product in products:
            if not re.fullmatch(r"teamspirit-jp\d+", product["id"]) or product.get("orderByInquiry"):
                continue
            with self.subTest(product=product["id"]):
                path = ROOT / "products" / product["id"] / "index.html"
                page = path.read_text(encoding="utf-8")
                options = PriceChoices(page).choices
                for kind, price in (("shirt", 3500), ("pants", 2000), ("set", 4800)):
                    option = options[kind]
                    self.assertEqual(option["data-price"], f"¥{price:,}")
                    self.assertEqual(option["data-price-num"], str(price))
                    old_price = int(re.sub(r"\D", "", option["data-old"]))
                    self.assertEqual(option["data-rate"], f"{(1-price/old_price):.0%}")
                self.assertEqual(product["shirtPrice"], options["shirt"]["data-price"])
                self.assertNotIn("3,100", page)
                checked.add(product["id"])
        self.assertIn("teamspirit-jp01", checked)


if __name__ == "__main__":
    unittest.main()
