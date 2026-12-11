"""Shelf-edge labels: the product on the left, its price on the right."""
from hard.checkout import format_cents

LABEL_WIDTH = 24


def shelf_label(name, price_cents, width=LABEL_WIDTH):
    """Return a label of exactly ``width`` characters, cutting a long name to fit."""
    price = format_cents(price_cents)
    room = width - len(price) - 1
    if room < 1:
        raise ValueError(f"width {width} is too narrow for the price {price}")
    return f"{name[:room]:<{room}} {price}"
