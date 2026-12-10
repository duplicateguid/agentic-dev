"""Turn a basket into a receipt."""
from dataclasses import dataclass

from .pricing import unit_price_cents


@dataclass(frozen=True)
class ReceiptLine:
    name: str
    quantity: int
    unit_cents: int

    @property
    def total_cents(self):
        return self.quantity * self.unit_cents


@dataclass(frozen=True)
class Receipt:
    customer: str
    lines: tuple

    @property
    def total_cents(self):
        return sum(line.total_cents for line in self.lines)


def format_cents(cents):
    """Return cents as a decimal amount, for example ``12.05``."""
    return f"{cents // 100}.{cents % 100:02d}"


class Checkout:
    """The till: one instance serves every customer of the shop."""

    def __init__(self, catalog):
        self._catalog = catalog

    def quote(self, customer, basket):
        """Price a basket, given as a mapping of SKU to quantity."""
        if not basket:
            raise ValueError("the basket is empty")
        lines = tuple(self._line(customer, sku, quantity) for sku, quantity in basket.items())
        return Receipt(customer.name, lines)

    def _line(self, customer, sku, quantity):
        if quantity < 1:
            raise ValueError(f"{sku}: quantity must be at least 1")
        product = self._catalog.get(sku)
        return ReceiptLine(product.name, quantity, unit_price_cents(product, customer, quantity))


def render(receipt):
    """Return the receipt as printable text."""
    rows = [f"Receipt for {receipt.customer}"]
    rows += [
        f"{line.quantity} x {line.name} @ {format_cents(line.unit_cents)}"
        f" = {format_cents(line.total_cents)}"
        for line in receipt.lines
    ]
    rows.append(f"Total {format_cents(receipt.total_cents)}")
    return "\n".join(rows)
