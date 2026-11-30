// Summary lines of a booking (spec section 6).

import { buildAuditorium } from '../seat-selection/auditorium';
import { formatPrice, unitPrice } from '../seat-selection/pricing';
import { isUnitSelected } from '../seat-selection/selection';

export interface SummaryItem {
  /** Stable key of the item: its seat identifiers. */
  key: string;
  row: number;
  /** A seat's column number, or `Couch <a>-<b>` for a couch. */
  seat: string;
  identifiers: string[];
  price: number;
  priceLabel: string;
}

/** One item per selected seat or couch, ordered by row and then by column. */
export function summaryItems(seats: readonly string[]): SummaryItem[] {
  const selected = new Set(seats);
  return buildAuditorium([]).flatMap((row) =>
    row.units
      .filter((unit) => isUnitSelected(unit, selected))
      .map((unit) => {
        const price = unitPrice(unit);
        return {
          key: unit.identifiers.join(','),
          row: row.number,
          seat: unit.couch ? `Couch ${unit.columnStart}-${unit.columnEnd}` : `${unit.columnStart}`,
          identifiers: unit.identifiers,
          price,
          priceLabel: formatPrice(price),
        };
      }),
  );
}

/** The sum of the listed prices, in PLN. */
export function totalAmount(items: readonly SummaryItem[]): number {
  return items.reduce((total, item) => total + item.price, 0);
}

/** `Total: <sum> PLN`, the sum of the listed prices. */
export function totalLabel(items: readonly SummaryItem[]): string {
  return `Total: ${formatPrice(totalAmount(items))}`;
}
