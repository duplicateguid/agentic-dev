"""Fleet Commander (acts 05, 07, 08) checks. Stub created by B0; block B4 owns and extends it."""
import unittest

from _shared import TRACK_FLEET, act_path, act_registration

OWNED_ACTS = (5, 7, 8)


class FleetActTests(unittest.TestCase):
    def test_owned_acts_register_on_the_fleet_track(self):
        for order in OWNED_ACTS:
            with self.subTest(order=order):
                self.assertEqual(act_registration(act_path(order))[2], TRACK_FLEET)


if __name__ == "__main__":
    unittest.main()
