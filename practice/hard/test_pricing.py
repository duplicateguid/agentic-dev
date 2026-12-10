import unittest

from .catalog import Catalog
from .pricing import Customer, apply_discount, unit_price_cents

MUG = "MUG-01"
GUEST = Customer("Gus")
MEMBER = Customer("Mia", member=True)


class PricingTests(unittest.TestCase):
    def test_discount_rounds_half_up(self):
        for price, discount, expected in ((1000, 1000, 900), (5, 1000, 5), (333, 500, 316)):
            with self.subTest(price=price, discount=discount):
                self.assertEqual(apply_discount(price, discount), expected)

    def test_unit_price(self):
        cases = (
            (MUG, GUEST, 1, 1200),
            (MUG, MEMBER, 1, 1080),
            (MUG, GUEST, 10, 1140),
            ("TEE-02", GUEST, 1, 2375),
            ("BAG-04", MEMBER, 1, 1385),
        )
        for sku, customer, quantity, expected in cases:
            with self.subTest(sku=sku, member=customer.member, quantity=quantity):
                product = Catalog().get(sku)
                self.assertEqual(unit_price_cents(product, customer, quantity), expected)
