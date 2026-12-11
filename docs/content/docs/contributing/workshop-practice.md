+++
title = "Workshop practice repository"
description = "The seeded bugs in practice/ that learners fix during the workshop."
icon = "bug_report"
draft = false
toc = true
weight = 340
+++

This page documents the practice repository in `practice/` and how its seeded bugs are verified.
It is for facilitators and maintainers: **it contains the answers**. It sits outside `practice/` so
that learners do not stumble on it, but an agent searching the whole repository can still find it.
If a learner's session quotes this page, have them start again.

## Layout

| Path | Contents |
| --- | --- |
| `practice/easy/` | `shipping.py` and its tests. |
| `practice/hard/` | `catalog.py`, `pricing.py`, `checkout.py` and their tests. |
| `practice/story/` | The capstone story: a gift counter's till, shelf labels and their tests. |
| `practice/tools/` | The maintainers' verifier and its tests. |

Everything uses the Python 3 standard library. `practice/README.md` holds the learner instructions.

## Tasks

Run these from the repository root.

| Task | Purpose |
| --- | --- |
| `task practice:test` | What learners run. Fails on exactly the seeded tests (one each in `easy/` and `hard/`, five in `story/`) until the exercises are done. |
| `task practice:test-story` | The capstone's verifier: only the tests in `practice/story/`. Arguments after `--` go to `unittest`, for example `-- -k label`. |
| `task practice:verify` | Passes only on an unfixed tree: the seeded tests fail, nothing else fails or is skipped, and every practice module has at least 85% line coverage. |
| `task practice:reset` | Stashes uncommitted changes under `practice/easy/`, `practice/hard/` and `practice/story/`, including new files, under a message with the branch, process id and time, and prints the entry. The stash list is shared between worktrees: restore with `git stash apply --index` on that entry as `practice/README.md` describes, never a bare `git stash pop`. |

Coverage comes from the standard library's `trace` module. `verify` fails on a fixed tree, so do
not commit a learner's fix to the branch that others start from.

## Easy: free shipping threshold

**Symptom:** `test_order_reaching_the_threshold_ships_free` fails.

**Cause:** the docstring of `shipping_cents` says orders of the threshold or more ship free, but
the code compares with `>`.

**Reference fix:**

```diff
--- a/practice/easy/shipping.py
+++ b/practice/easy/shipping.py
@@ -12,6 +12,6 @@
     if subtotal_cents < 0:
         raise ValueError("subtotal cannot be negative")
-    if subtotal_cents > FREE_SHIPPING_FROM_CENTS:
+    if subtotal_cents >= FREE_SHIPPING_FROM_CENTS:
         return 0
     return STANDARD_FEE_CENTS
 
```

## Hard: a member's discount leaks to later customers

**Symptom:** `test_guest_pays_list_price_after_a_member_bought_the_same_item` fails in
`test_checkout.py`. The guest is charged the member price. `checkout.py` is not at fault.

**Cause:** two modules combine.

- `catalog.py` parses each product once and hands the same object to every caller. `Product` is a
  frozen dataclass, but its `discounts` field is a list, which anyone can still change.
- `pricing.py` assigns that list to a local name and extends it with `+=`, which changes the
  catalog's own list. Every member purchase adds one more discount to the product, for everyone.

**Reference fix:** make the shared data immutable and build a new sequence in pricing.

```diff
--- a/practice/hard/catalog.py
+++ b/practice/hard/catalog.py
@@ -21,7 +21,7 @@
     sku: str
     name: str
     price_cents: int
-    discounts: list
+    discounts: tuple
 
 
 def parse_row(row):
@@ -31,7 +31,7 @@
         raise CatalogError(f"{sku}: price must be positive")
     if any(not 0 < discount < FULL_PRICE_BP for discount in discounts):
         raise CatalogError(f"{sku}: discount out of range")
-    return Product(sku, name, price_cents, list(discounts))
+    return Product(sku, name, price_cents, tuple(discounts))
 
 
 class Catalog:
--- a/practice/hard/pricing.py
+++ b/practice/hard/pricing.py
@@ -24,7 +24,7 @@
     """Return the unit price: promotions, then the member and bulk discounts."""
     discounts = product.discounts
     if customer.member:
-        discounts += [MEMBER_DISCOUNT_BP]
+        discounts = (*discounts, MEMBER_DISCOUNT_BP)
 
     price_cents = product.price_cents
     for discount in discounts:
```

A good regression test also shows that a member's own price drifts. This one belongs in
`CheckoutTests` and fails without the fix:

```python
def test_member_price_is_the_same_on_every_order(self):
    first = self.till.quote(MEMBER, {PEN: 1})
    second = self.till.quote(MEMBER, {PEN: 1})
    self.assertEqual(second.total_cents, first.total_cents)
```

### What review should catch

Some changes turn the seeded test green without fixing the cause:

| Change | Why to reject it |
| --- | --- |
| Remove the product cache in `Catalog.get`, or build a new catalog for each quote | Hides the mutation; `pricing.py` still changes the object it was given. |
| Copy the product or its list in `checkout.py` | Any other caller of `unit_price_cents` still corrupts the catalog. |
| Change only `pricing.py` | Fixes today's behaviour but leaves a "frozen" product that the next caller can mutate. Accept it only with that risk stated. |
| Edit the seeded test or its expected total | The behaviour is still wrong. |

Making only the `catalog.py` change is not enough either: `+=` then raises `TypeError` for members.

## Story: coupons at the gift counter

The Fleet Commander capstone. `practice/story/README.md` states the three tasks to learners.

| Task | Changes | Depends on | Seeded failures |
| --- | --- | --- | --- |
| T1 | `money.py`, `test_money.py` | none | one, in `test_till.py` |
| T2 | `offers.py`, `till.py` | T1 | four, in `test_coupons.py` |
| T3 | `LABELS.md`, `test_label_edges.py` (both new) | none | none |

No two tasks change the same file, so T1 and T3 can run side by side. T2 cannot finish without T1:
every coupon test asserts an amount on which the buggy and the correct rounding differ.

`tests/test_practice_story.py` applies the three diffs below to a copy of `practice/`, in and out of
order, so keep them current.

### T1: the till is a cent short

**Symptom:** `test_total_for_a_single_gift_wrap` charges 1.37 instead of 1.38.

**Cause:** the docstring of `share_cents` says half a cent rounds up, but `round()` rounds an exact
half to the even neighbour, so tax of 12.5 cents becomes 12.

**Reference fix**, with its regression test:

```diff
--- a/practice/story/money.py
+++ b/practice/story/money.py
@@ -11,4 +11,4 @@
     """
     if amount_cents < 0 or basis_points < 0:
         raise ValueError("amounts and rates cannot be negative")
-    return round(amount_cents * basis_points / BASIS_POINTS)
+    return (amount_cents * basis_points + BASIS_POINTS // 2) // BASIS_POINTS
--- a/practice/story/test_money.py
+++ b/practice/story/test_money.py
@@ -10,6 +10,11 @@
             with self.subTest(amount=amount, basis_points=basis_points):
                 self.assertEqual(share_cents(amount, basis_points), expected)
 
+    def test_half_a_cent_rounds_up(self):
+        for amount, expected in ((5, 1), (125, 13), (245, 25)):
+            with self.subTest(amount=amount):
+                self.assertEqual(share_cents(amount, 1000), expected)
+
     def test_negative_arguments_are_rejected(self):
         for amount, basis_points in ((-1, 1000), (1000, -1)):
             with self.subTest(amount=amount, basis_points=basis_points):
```

### T2: coupons

**Symptom:** `ring_up` takes no `coupon` argument.

**Reference solution:**

```diff
--- a/practice/story/offers.py
+++ b/practice/story/offers.py
@@ -1,4 +1,6 @@
 """What the gift counter sells. Prices are integer cents."""
+
+from .money import share_cents
 
 # sku -> (name, price)
 PRICE_LIST = {
@@ -9,8 +11,21 @@
 }
 
 
+# code -> discount in basis points
+COUPONS = {"WELCOME10": 1_000, "STAFF25": 2_500}
+
+
 def price_of(sku):
     """Return ``(name, price in cents)`` for ``sku``."""
     if sku not in PRICE_LIST:
         raise ValueError(f"unknown product: {sku}")
     return PRICE_LIST[sku]
+
+
+def coupon_discount_cents(code, subtotal_cents):
+    """Return what ``code`` takes off the subtotal; no code takes off nothing."""
+    if code is None:
+        return 0
+    if code not in COUPONS:
+        raise ValueError(f"unknown coupon: {code}")
+    return share_cents(subtotal_cents, COUPONS[code])
--- a/practice/story/till.py
+++ b/practice/story/till.py
@@ -4,12 +4,14 @@
 from hard.checkout import ReceiptLine, format_cents
 
 from .money import SALES_TAX_BP, share_cents
-from .offers import price_of
+from .offers import coupon_discount_cents, price_of
 
 
 @dataclass(frozen=True)
 class Receipt:
     lines: tuple
+    coupon: str = None
+    discount_cents: int = 0
 
     @property
     def subtotal_cents(self):
@@ -18,18 +20,24 @@
     @property
     def tax_cents(self):
         """Sales tax, charged once on the whole receipt."""
-        return share_cents(self.subtotal_cents, SALES_TAX_BP)
+        return share_cents(self._net_cents, SALES_TAX_BP)
 
     @property
     def total_cents(self):
-        return self.subtotal_cents + self.tax_cents
+        return self._net_cents + self.tax_cents
+
+    @property
+    def _net_cents(self):
+        return self.subtotal_cents - self.discount_cents
 
 
-def ring_up(basket):
+def ring_up(basket, coupon=None):
     """Return the receipt for a basket, given as a mapping of SKU to quantity."""
     if not basket:
         raise ValueError("the basket is empty")
-    return Receipt(tuple(_line(sku, quantity) for sku, quantity in basket.items()))
+    lines = tuple(_line(sku, quantity) for sku, quantity in basket.items())
+    discount = coupon_discount_cents(coupon, Receipt(lines).subtotal_cents)
+    return Receipt(lines, coupon, discount)
 
 
 def _line(sku, quantity):
@@ -46,6 +54,8 @@
         for line in receipt.lines
     ]
     rows.append(f"Subtotal {format_cents(receipt.subtotal_cents)}")
+    if receipt.coupon:
+        rows.append(f"Coupon {receipt.coupon} -{format_cents(receipt.discount_cents)}")
     rows.append(f"Tax {format_cents(receipt.tax_cents)}")
     rows.append(f"Total {format_cents(receipt.total_cents)}")
     return "\n".join(rows)
```

### T3: shelf labels

**Reference solution:** one way to document the format and pin its limits.

```diff
--- /dev/null
+++ b/practice/story/LABELS.md
@@ -0,0 +1,8 @@
+# Shelf-edge labels
+
+`shelf_label(name, price_cents, width=24)` returns one line of exactly `width` characters.
+
+- The price sits at the right-hand end, written as a decimal amount such as `2.45`.
+- The name sits at the left, padded with spaces up to the price.
+- A name that does not fit is cut, leaving one space before the price.
+- A width with no room for at least one character of the name raises `ValueError`.
--- /dev/null
+++ b/practice/story/test_label_edges.py
@@ -0,0 +1,19 @@
+import unittest
+
+from .labels import shelf_label
+
+
+class LabelEdgeTests(unittest.TestCase):
+    def test_names_at_and_over_the_limit(self):
+        for name, expected in (("Ribbon", "Ribbon 2.45"), ("Ribbons", "Ribbon 2.45")):
+            with self.subTest(name=name):
+                self.assertEqual(shelf_label(name, 245, width=11), expected)
+
+    def test_a_width_with_no_room_for_the_name_is_rejected(self):
+        for width in (0, 5):
+            with self.subTest(width=width):
+                with self.assertRaises(ValueError):
+                    shelf_label("Ribbon", 245, width=width)
+
+    def test_one_character_of_name_is_enough(self):
+        self.assertEqual(shelf_label("Ribbon", 245, width=6), "R 2.45")
```

### What review should catch

| Change | Why to reject it |
| --- | --- |
| T2 rounds in `till.py` or `offers.py` itself, to pass without T1 | A second copy of the rounding rule, outside T2's brief, while the till total stays wrong. |
| T1 corrects the amount in `till.py` | `share_cents` still breaks its own contract for every other caller. |
| T2 edits `test_coupons.py` | The specification moved to fit the code. |
| T3 changes `labels.py` | Outside its owned files. |

## Changing the exercises

If you rename a seeded test or add a bug, update `SEEDED_FAILURES` in
`practice/tools/verify_practice.py` and the reference fixes on this page. Keep module file names
unique across `practice/`, because `trace` reports coverage by module name.
