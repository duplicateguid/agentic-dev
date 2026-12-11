import unittest

from .money import share_cents


class ShareTests(unittest.TestCase):
    def test_shares_of_an_amount(self):
        cases = ((1000, 1000, 100), (999, 1000, 100), (1798, 2500, 450), (0, 1000, 0))
        for amount, basis_points, expected in cases:
            with self.subTest(amount=amount, basis_points=basis_points):
                self.assertEqual(share_cents(amount, basis_points), expected)

    def test_negative_arguments_are_rejected(self):
        for amount, basis_points in ((-1, 1000), (1000, -1)):
            with self.subTest(amount=amount, basis_points=basis_points):
                with self.assertRaises(ValueError):
                    share_cents(amount, basis_points)
