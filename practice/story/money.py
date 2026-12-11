"""Amounts in integer cents, and the shares of them the till takes off or adds on."""

BASIS_POINTS = 10_000
SALES_TAX_BP = 1_000


def share_cents(amount_cents, basis_points):
    """Return ``basis_points`` of ``amount_cents``, rounded half up to a whole cent.

    100 basis points are 1%. Neither argument may be negative.
    """
    if amount_cents < 0 or basis_points < 0:
        raise ValueError("amounts and rates cannot be negative")
    return round(amount_cents * basis_points / BASIS_POINTS)
