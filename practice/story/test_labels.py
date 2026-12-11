import unittest

from .labels import LABEL_WIDTH, shelf_label


class LabelTests(unittest.TestCase):
    def test_a_short_name_is_padded_to_the_label_width(self):
        label = shelf_label("Ribbon", 245)
        self.assertEqual(label, "Ribbon              2.45")
        self.assertEqual(len(label), LABEL_WIDTH)
