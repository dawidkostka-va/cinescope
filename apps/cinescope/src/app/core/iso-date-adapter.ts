import { Injectable } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';

@Injectable()
export class IsoDateAdapter extends NativeDateAdapter {
  override parse(value: unknown, parseFormat?: unknown): Date | null {
    if (typeof value === 'string') {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
      if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }
    return super.parse(value, parseFormat);
  }
}
