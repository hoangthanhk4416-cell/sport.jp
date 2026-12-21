"""Exercise startup with no network and no writes to the real editor runtime."""
import runpy
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]


class HomepagePersistence(unittest.TestCase):
    def test_editor_refresh(self):
        with tempfile.TemporaryDirectory() as folder:
            repo = Path(folder)
            backend = repo / "admin_backend"
            seed = backend / "seed/site"
            runtime = backend / "runtime/site"
            (seed / "assets").mkdir(parents=True)
            for path in ("server.py", "seo_generator.py", "seed/site/assets/uniform-size-chart.js"):
                shutil.copy2(ROOT / "admin_backend" / path, backend / path)
            seed_html = b'<script>window.SITE_DATA={"products":[]};</script>'
            (seed / "index.html").write_bytes(seed_html)
            (repo / "CNAME").write_text("teamspiritsport.jp")
            homepage = b'<main class="ts-home-main"></main><script>window.SITE_DATA={"products":[{"id":"jp01","name":"A"}]};</script>'
            (repo / "index.html").write_bytes(homepage)
            (repo / "assets").mkdir()
            (repo / "assets/home-main.js").write_text("/* live */")
            (repo / "design/studio").mkdir(parents=True)
            (repo / "design/studio/index.html").write_text("Studio")

            # Fresh checkout. Run startup setup only, without __main__'s external sync.
            with patch.object(sys, "path", [str(backend), *sys.path]):
                server = runpy.run_path(str(backend / "server.py"))
            index = runtime / "index.html"
            self.assertEqual(index.read_bytes(), homepage)
            self.assertEqual((runtime / "assets/home-main.js").read_text(), "/* live */")
            self.assertEqual((runtime / "design/studio/index.html").read_text(), "Studio")

            # A checked-in partial runtime carries the untouched seed payload.
            index.write_bytes(b"<main>old</main>" + seed_html)
            server["prepare_root"]()
            self.assertEqual(index.read_bytes(), homepage)

            # Preserve the editor's custom data verbatim even on subsequent updates.
            changed = b'{\r\n  "products": [], "topNotice": "edited"\r\n}'
            index.write_bytes(seed_html.replace(b'{"products":[]}', changed))
            server["prepare_root"]()
            self.assertEqual(index.read_bytes(), homepage.replace(b'{"products":[{"id":"jp01","name":"A"}]}', changed))
            self.assertEqual((runtime / "design/studio/index.html").read_text(), "Studio")

            # A standalone editor still uses its own seed and keeps edited data.
            (repo / "index.html").unlink()
            server["prepare_root"]()
            self.assertEqual(index.read_bytes(), seed_html.replace(b'{"products":[]}', changed))


if __name__ == "__main__":
    unittest.main()
