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
| `practice/tools/` | The maintainers' verifier and its tests. |

Everything uses the Python 3 standard library. `practice/README.md` holds the learner instructions.

## Tasks

Run these from the repository root.

| Task | Purpose |
| --- | --- |
| `task practice:test` | What learners run. Fails on exactly the two seeded tests until the bugs are fixed. |
| `task practice:verify` | Passes only on an unfixed tree: the seeded tests fail, nothing else fails or is skipped, and every practice module has at least 85% line coverage. |
| `task practice:reset` | Stashes uncommitted changes under `practice/easy/` and `practice/hard/`, including new files, under a message with the branch, process id and time, and prints the entry. The stash list is shared between worktrees: restore with `git stash apply --index` on that entry as `practice/README.md` describes, never a bare `git stash pop`. |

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

## Changing the exercises

If you rename a seeded test or add a bug, update `SEEDED_FAILURES` in
`practice/tools/verify_practice.py` and the reference fixes on this page. Keep module file names
unique across `practice/`, because `trace` reports coverage by module name.
