"""Guard static exports against accidentally re-enabling web checkout."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LINE = 'https://lin.ee/qE1TJJ5'
INSTAGRAM = 'https://www.instagram.com/teamspirit_jp/'


class ContactStorefront(unittest.TestCase):
    def test_product_contacts_and_size_configurator(self):
        count = 0
        for page in (ROOT / 'products').glob('*/index.html'):
            html = page.read_text(encoding='utf-8')
            if '/assets/theme.css' not in html:  # legacy redirects
                continue
            count += 1
            with self.subTest(page=page.parent.name):
                info = html.split('class="product-info"', 1)[1].split('</article>', 1)[0]
                for url in (LINE, INSTAGRAM):
                    self.assertIn(f'href="{url}"', info)
                for script in ('contact-tracking.js', 'storefront.js'):
                    self.assertIn('/assets/' + script, html)
                self.assertNotIn('class="ts-order-button"', html)
                if 'class="product-options"' in info:
                    self.assertIn('/assets/order-flow.js', html)
                    self.assertIn('id="productQuantity"', info)
                    self.assertIn('id="selectedOption"', info)
        self.assertGreater(count, 0)

    def test_no_checkout_entry_points(self):
        for name in ('index.html', 'assets/order-flow.js', 'assets/home-store.js', 'assets/storefront.js'):
            with self.subTest(source=name):
                text = (ROOT / name).read_text(encoding='utf-8')
                for action in ('openCart(', 'openProductOptions(', 'openTeamspiritStoredCartOrder',
                               'addSelectedToCart(', 'ts-cart-checkout', 'teamspirit_cart_v1'):
                    self.assertNotIn(action, text)

    def test_home_gallery_and_original_reviews(self):
        home = (ROOT / 'index.html').read_text(encoding='utf-8')
        anchors = ['pick-football', 'pick-training', 'works', 'customer-voices', 'pick-basketball', 'pick-shell']
        positions = [home.index(f'id="{key}"') for key in anchors]
        self.assertEqual(positions, sorted(positions))
        gallery = home[positions[2]:positions[4]]
        photos = re.findall(r'<a class="field-shot" href="([^"]+)"', gallery)
        self.assertGreaterEqual(len(set(photos)), 23)
        for url in photos:
            self.assertTrue((ROOT / url.lstrip('/')).is_file(), url)
        quotes = re.findall(r'<p class="review-body-text">(.+?)</p>', gallery)
        self.assertTrue(quotes)
        self.assertEqual(len(quotes), len(set(quotes)))
        for url in (LINE, INSTAGRAM):
            self.assertIn(f'href="{url}"', gallery)


if __name__ == '__main__':
    unittest.main()
