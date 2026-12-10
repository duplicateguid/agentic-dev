import unittest

from .shipping import (
    FREE_SHIPPING_FROM_CENTS,
    STANDARD_FEE_CENTS,
    order_total_cents,
    shipping_cents,
)


class ShippingTests(unittest.TestCase):
    def test_small_orders_pay_the_standard_fee(self):
        for subtotal in (0, 1, FREE_SHIPPING_FROM_CENTS - 1):
            with self.subTest(subtotal=subtotal):
                self.assertEqual(shipping_cents(subtotal), STANDARD_FEE_CENTS)

    def test_large_orders_ship_free(self):
        self.assertEqual(shipping_cents(FREE_SHIPPING_FROM_CENTS + 1), 0)

    def test_order_reaching_the_threshold_ships_free(self):
        self.assertEqual(shipping_cents(FREE_SHIPPING_FROM_CENTS), 0)

    def test_total_includes_shipping(self):
        self.assertEqual(order_total_cents(1000), 1000 + STANDARD_FEE_CENTS)

    def test_negative_subtotal_is_rejected(self):
        with self.assertRaises(ValueError):
            shipping_cents(-1)
