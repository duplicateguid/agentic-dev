# Story: coupons at the gift counter

The Fleet Commander capstone (Section 08). The shop's gift counter has a till and shelf labels, and
three tasks are waiting for a story fleet.

| File | What it holds |
| --- | --- |
| `till.py` | Rings up a basket and prints the receipt. |
| `offers.py` | The price list. |
| `money.py` | Shares of an amount, such as sales tax. |
| `labels.py` | Shelf-edge labels. |

The till and the labels reuse the receipt line and amount formatting in `../hard/checkout.py`. No
task changes anything outside this folder.

## The tasks

### T1 · Correct the till total

A customer who bought a single gift wrap was charged the wrong total, and one test in
`test_till.py` fails. Find the cause, fix it there and add a regression test next to it. Do not
edit existing tests.

### T2 · Add coupons

Builds on T1: its expected amounts only come out once T1 is in its base.

- `ring_up(basket, coupon=None)` accepts `WELCOME10` (10% off the subtotal) and `STAFF25` (25% off).
- The discount is a share of the subtotal, worked out the same way as the tax. Tax is charged on
  what is left. The receipt exposes `discount_cents`.
- The printed receipt shows `Coupon <code> -<amount>` between the subtotal and the tax, only when a
  code was used.
- An unknown code raises `ValueError`.

`test_coupons.py` specifies the behaviour. Do not edit it.

### T3 · Document and pin down shelf labels

Independent of T1 and T2. Write `LABELS.md` describing the label format of `labels.py`, and add
`test_label_edges.py` pinning what happens at its limits: a name that exactly fits, a name that is
cut, and a width too narrow for the price. Do not change `labels.py`.

## Running the tests

From the repository root:

```bash
task practice:test-story
task practice:test-story -- -k label
```

The story is done when `task practice:test-story` passes.
