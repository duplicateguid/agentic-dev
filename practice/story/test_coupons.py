"""The coupon feature (task T2 in README.md), written before it exists."""
import unittest

from .till import render, ring_up

CARD = "CARD-01"
WRAP = "WRAP-02"
RIBBON = "RIB-04"
WELCOME = "WELCOME10"
STAFF = "STAFF25"


def totals(receipt):
    return (receipt.subtotal_cents, receipt.discount_cents, receipt.tax_cents, receipt.total_cents)


class CouponTests(unittest.TestCase):
    def test_welcome_coupon_takes_ten_percent_off_before_tax(self):
        self.assertEqual(totals(ring_up({WRAP: 1}, coupon=WELCOME)), (125, 13, 11, 123))

    def test_staff_coupon_takes_a_quarter_off_before_tax(self):
        self.assertEqual(totals(ring_up({CARD: 2}, coupon=STAFF)), (700, 175, 53, 578))

    def test_receipt_shows_the_coupon_only_when_one_is_used(self):
        self.assertEqual(
            render(ring_up({CARD: 2, WRAP: 1}, coupon=WELCOME)),
            "2 x Greeting card = 7.00\n1 x Gift wrap = 1.25\nSubtotal 8.25\n"
            "Coupon WELCOME10 -0.83\nTax 0.74\nTotal 8.16",
        )
        self.assertEqual(
            render(ring_up({RIBBON: 1})),
            "1 x Ribbon = 2.45\nSubtotal 2.45\nTax 0.25\nTotal 2.70",
        )

    def test_an_unknown_code_is_rejected(self):
        with self.assertRaises(ValueError):
            ring_up({RIBBON: 1}, coupon="FREE100")
        self.assertEqual(totals(ring_up({RIBBON: 1}, coupon=None)), (245, 0, 25, 270))
