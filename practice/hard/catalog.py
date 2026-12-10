"""The product catalog. Prices are integer cents; discounts are basis points (100 = 1%)."""
from dataclasses import dataclass

FULL_PRICE_BP = 10_000

# (sku, name, list price in cents, standing promotional discounts)
DEFAULT_ROWS = (
    ("MUG-01", "Enamel mug", 1200, ()),
    ("TEE-02", "Logo t-shirt", 2500, (500,)),
    ("PEN-03", "Fountain pen", 3400, ()),
    ("BAG-04", "Canvas bag", 1800, (1000, 500)),
)


class CatalogError(ValueError):
    """A catalog row is invalid or a product does not exist."""


@dataclass(frozen=True)
class Product:
    sku: str
    name: str
    price_cents: int
    discounts: list


def parse_row(row):
    """Validate one catalog row and return its ``Product``."""
    sku, name, price_cents, discounts = row
    if price_cents <= 0:
        raise CatalogError(f"{sku}: price must be positive")
    if any(not 0 < discount < FULL_PRICE_BP for discount in discounts):
        raise CatalogError(f"{sku}: discount out of range")
    return Product(sku, name, price_cents, list(discounts))


class Catalog:
    """Look products up by SKU. Each row is parsed on first use and then reused."""

    def __init__(self, rows=DEFAULT_ROWS):
        self._rows = {row[0]: row for row in rows}
        self._products = {}

    def get(self, sku):
        """Return the product for ``sku``."""
        if sku not in self._products:
            if sku not in self._rows:
                raise CatalogError(f"unknown product: {sku}")
            self._products[sku] = parse_row(self._rows[sku])
        return self._products[sku]
