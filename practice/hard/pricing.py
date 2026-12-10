"""Work out what one customer pays for one unit of a product."""
from dataclasses import dataclass

from .catalog import FULL_PRICE_BP

MEMBER_DISCOUNT_BP = 1000
BULK_DISCOUNT_BP = 500
BULK_MIN_QUANTITY = 10


@dataclass(frozen=True)
class Customer:
    name: str
    member: bool = False


def apply_discount(price_cents, discount_bp):
    """Return the price after one discount, rounded half up to a whole cent."""
    kept = price_cents * (FULL_PRICE_BP - discount_bp)
    return (kept + FULL_PRICE_BP // 2) // FULL_PRICE_BP


def unit_price_cents(product, customer, quantity):
    """Return the unit price: promotions, then the member and bulk discounts."""
    discounts = product.discounts
    if customer.member:
        discounts += [MEMBER_DISCOUNT_BP]

    price_cents = product.price_cents
    for discount in discounts:
        price_cents = apply_discount(price_cents, discount)
    if quantity >= BULK_MIN_QUANTITY:
        price_cents = apply_discount(price_cents, BULK_DISCOUNT_BP)
    return price_cents
