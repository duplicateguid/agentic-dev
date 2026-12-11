"""What the gift counter sells. Prices are integer cents."""

# sku -> (name, price)
PRICE_LIST = {
    "CARD-01": ("Greeting card", 350),
    "WRAP-02": ("Gift wrap", 125),
    "INK-03": ("Ink cartridge", 899),
    "RIB-04": ("Ribbon", 245),
}


def price_of(sku):
    """Return ``(name, price in cents)`` for ``sku``."""
    if sku not in PRICE_LIST:
        raise ValueError(f"unknown product: {sku}")
    return PRICE_LIST[sku]
