"""Check delivery estimates in both generated and published product markup."""
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'admin_backend'))
import seo_generator


def product_offers(html):
    blocks = re.findall(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
                        html, re.I | re.S)
    for block in blocks:
        schema = json.loads(block)
        nodes = schema if isinstance(schema, list) else schema.get('@graph', [schema])
        for node in nodes:
            if node.get('@type') == 'Product':
                offers = node['offers']
                yield from (offers if isinstance(offers, list) else [offers])


class DeliveryTimeTests(unittest.TestCase):
    def check_shipping(self, offer):
        shipping = offer['shippingDetails']
        self.assertEqual(shipping['@type'], 'OfferShippingDetails')
        self.assertEqual(shipping['shippingDestination']['addressCountry'], 'JP')
        self.assertEqual(shipping['shippingRate']['currency'], 'JPY')
        self.assertEqual(shipping['shippingRate']['value'], 600)
        delivery = shipping['deliveryTime']
        self.assertEqual(delivery['@type'], 'ShippingDeliveryTime')
        stages = [delivery['handlingTime'], delivery['transitTime']]
        for stage in stages:
            self.assertEqual(stage['@type'], 'QuantitativeValue')
            self.assertEqual(stage['unitCode'], 'DAY')
            self.assertGreaterEqual(stage['minValue'], 0)
            self.assertLessEqual(stage['minValue'], stage['maxValue'])
        self.assertEqual(sum(stage['minValue'] for stage in stages), 14)
        self.assertEqual(sum(stage['maxValue'] for stage in stages), 21)

    def test_exported_offers(self):
        policy = (ROOT / 'shipping/index.html').read_text(encoding='utf-8')
        self.assertIn('14〜21日', policy)
        checked = set()
        for page in (ROOT / 'products').glob('*/index.html'):
            with self.subTest(product=page.parent.name):
                html = page.read_text(encoding='utf-8')
                for offer in product_offers(html):
                    self.check_shipping(offer)
                    checked.add(page.parent.name)
        self.assertIn('volleyball-volt', checked)
        self.assertIn('teamspirit-jp21', checked)

    def test_new_product_pages(self):
        for category in ('volleyball', 'football'):
            with self.subTest(category=category):
                product = {'id': 'sample', 'name': 'Sample', 'category': category,
                           'price': '¥4,800', 'image': '/assets/sample.jpg'}
                _, html = seo_generator.product_page(product, {'products': [product]})
                offers = list(product_offers(html))
                self.assertEqual(len(offers), 1)
                self.check_shipping(offers[0])


if __name__ == '__main__':
    unittest.main()
