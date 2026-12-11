# Easy: free shipping threshold

> **Spoiler:** this file holds the answers to a workshop exercise. If you are taking the
> workshop, close it: you learn by doing the exercise, not by reading the answer.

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
