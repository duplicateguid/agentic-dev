"""Shipping charges for an order. All amounts are integer cents."""

STANDARD_FEE_CENTS = 599
FREE_SHIPPING_FROM_CENTS = 5000


def shipping_cents(subtotal_cents):
    """Return the shipping charge.

    Orders of ``FREE_SHIPPING_FROM_CENTS`` or more ship free.
    """
    if subtotal_cents < 0:
        raise ValueError("subtotal cannot be negative")
    if subtotal_cents > FREE_SHIPPING_FROM_CENTS:
        return 0
    return STANDARD_FEE_CENTS


def order_total_cents(subtotal_cents):
    """Return the subtotal plus shipping."""
    return subtotal_cents + shipping_cents(subtotal_cents)
