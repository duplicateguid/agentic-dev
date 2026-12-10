import unittest

from .catalog import Catalog, CatalogError, parse_row


MUG = "MUG-01"


class CatalogTests(unittest.TestCase):
    def test_get_returns_the_listed_product(self):
        product = Catalog().get(MUG)
        self.assertEqual((product.name, product.price_cents), ("Enamel mug", 1200))

    def test_unknown_sku_is_rejected(self):
        with self.assertRaises(CatalogError):
            Catalog().get("NOPE-00")

    def test_invalid_rows_are_rejected(self):
        for price, discounts in ((0, ()), (100, (0,)), (100, (10_000,))):
            with self.subTest(price=price, discounts=discounts):
                with self.assertRaises(CatalogError):
                    parse_row(("BAD-00", "Bad", price, discounts))
