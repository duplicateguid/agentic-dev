import unittest

from .till import render, ring_up

CARD = "CARD-01"
WRAP = "WRAP-02"
INK = "INK-03"


class TillTests(unittest.TestCase):
    def test_receipt_adds_tax_to_the_subtotal(self):
        receipt = ring_up({INK: 2})
        self.assertEqual(
            (receipt.subtotal_cents, receipt.tax_cents, receipt.total_cents), (1798, 180, 1978)
        )

    def test_total_for_a_single_gift_wrap(self):
        self.assertEqual(ring_up({WRAP: 1}).total_cents, 138)

    def test_render_lists_lines_and_totals(self):
        self.assertEqual(
            render(ring_up({CARD: 1})),
            "1 x Greeting card = 3.50\nSubtotal 3.50\nTax 0.35\nTotal 3.85",
        )

    def test_bad_baskets_are_rejected(self):
        for basket in ({}, {CARD: 0}, {"NOPE-00": 1}):
            with self.subTest(basket=basket):
                with self.assertRaises(ValueError):
                    ring_up(basket)
