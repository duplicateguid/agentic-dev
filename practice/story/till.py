"""Ring up a basket at the gift counter and print its receipt."""
from dataclasses import dataclass

from hard.checkout import ReceiptLine, format_cents

from .money import SALES_TAX_BP, share_cents
from .offers import price_of


@dataclass(frozen=True)
class Receipt:
    lines: tuple

    @property
    def subtotal_cents(self):
        return sum(line.total_cents for line in self.lines)

    @property
    def tax_cents(self):
        """Sales tax, charged once on the whole receipt."""
        return share_cents(self.subtotal_cents, SALES_TAX_BP)

    @property
    def total_cents(self):
        return self.subtotal_cents + self.tax_cents


def ring_up(basket):
    """Return the receipt for a basket, given as a mapping of SKU to quantity."""
    if not basket:
        raise ValueError("the basket is empty")
    return Receipt(tuple(_line(sku, quantity) for sku, quantity in basket.items()))


def _line(sku, quantity):
    if quantity < 1:
        raise ValueError(f"{sku}: quantity must be at least 1")
    name, price_cents = price_of(sku)
    return ReceiptLine(name, quantity, price_cents)


def render(receipt):
    """Return the receipt as printable text."""
    rows = [
        f"{line.quantity} x {line.name} = {format_cents(line.total_cents)}"
        for line in receipt.lines
    ]
    rows.append(f"Subtotal {format_cents(receipt.subtotal_cents)}")
    rows.append(f"Tax {format_cents(receipt.tax_cents)}")
    rows.append(f"Total {format_cents(receipt.total_cents)}")
    return "\n".join(rows)
