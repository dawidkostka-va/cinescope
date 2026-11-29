/** The row of the couches; every seat of this row belongs to a couch. */
export const COUCH_ROW = 15;

/** Price of one couch (two seats) in PLN. */
export const COUCH_PRICE = 89;

/** Seat identifier `R<row>C<column>`, e.g. `R7C12`. */
export function seatId(row: number, column: number): string {
  return `R${row}C${column}`;
}

export interface SeatPosition {
  row: number;
  column: number;
}

/** Parses a seat identifier; returns null when it is not one. */
export function parseSeatId(id: string): SeatPosition | null {
  const match = /^R(\d+)C(\d+)$/.exec(id);
  return match ? { row: Number(match[1]), column: Number(match[2]) } : null;
}

/** Price in PLN of one regular seat (the accessible seats of row 1 included) in the given row. */
export function seatPrice(row: number): number {
  if (row <= 5) {
    return 25;
  }
  if (row <= 10) {
    return 32;
  }
  return 39;
}

/** Formats an amount in PLN with two decimals and the suffix, e.g. `25.00 PLN`. */
export function formatPrice(amount: number): string {
  return `${amount.toFixed(2)} PLN`;
}
