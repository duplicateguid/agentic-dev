"""Pilot coordination (acts 03-04) checks. Stub created by B0; block B3 owns and extends it."""
import unittest

from _shared import TRACK_PILOT, act_path, act_registration

OWNED_ACTS = range(3, 5)


class PilotCoordinationActTests(unittest.TestCase):
    def test_owned_acts_register_on_the_pilot_track(self):
        for order in OWNED_ACTS:
            with self.subTest(order=order):
                self.assertEqual(act_registration(act_path(order))[2], TRACK_PILOT)


if __name__ == "__main__":
    unittest.main()
