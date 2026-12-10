"""Workshop engine and theme checks. Stub created by B0; block B1 owns and extends it."""
import unittest

from _shared import INDEX, WORKSHOP

ENGINE_FILES = ("assets/workshop.css", "assets/workshop.js")


class WorkshopEngineTests(unittest.TestCase):
    def test_engine_files_exist(self):
        self.assertTrue(INDEX.is_file())
        for name in ENGINE_FILES:
            with self.subTest(file=name):
                self.assertTrue((WORKSHOP / name).is_file())


if __name__ == "__main__":
    unittest.main()
