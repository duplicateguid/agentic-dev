import unittest

from .catalog import Catalog
from .checkout import Checkout, format_cents, render
from .pricing import Customer

MUG = "MUG-01"
PEN = "PEN-03"
GUEST = Customer("Gus")
MEMBER = Customer("Mia", member=True)


class CheckoutTests(unittest.TestCase):
    def setUp(self):
        self.till = Checkout(Catalog())

    def test_receipt_totals_every_line(self):
        receipt = self.till.quote(GUEST, {MUG: 2, PEN: 1})
        self.assertEqual(receipt.total_cents, 2 * 1200 + 3400)

    def test_guest_pays_list_price_after_a_member_bought_the_same_item(self):
        self.till.quote(MEMBER, {PEN: 1})
        receipt = self.till.quote(GUEST, {PEN: 1})
        self.assertEqual(receipt.total_cents, 3400)

    def test_bad_baskets_are_rejected(self):
        for basket in ({}, {MUG: 0}):
            with self.subTest(basket=basket):
                with self.assertRaises(ValueError):
                    self.till.quote(GUEST, basket)

    def test_render_lists_lines_and_total(self):
        text = render(self.till.quote(GUEST, {MUG: 2}))
        self.assertEqual(text, "Receipt for Gus\n2 x Enamel mug @ 12.00 = 24.00\nTotal 24.00")

    def test_format_cents_pads_the_fraction(self):
        self.assertEqual(format_cents(1205), "12.05")
