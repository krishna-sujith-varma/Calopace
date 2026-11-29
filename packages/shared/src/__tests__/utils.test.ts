import { describe, it, expect } from 'vitest';
import {
  kgToLbs,
  lbsToKg,
  cmToInches,
  inchesToCm,
  cmToFeetAndInches,
  feetAndInchesToCm,
  mlToFlOz,
  flOzToMl,
  formatNumberWithCommas,
  getTodayDateString,
} from '../utils.js';

describe('Unit Converters & Utils', () => {
  it('converts kg to lbs and vice versa accurately', () => {
    expect(kgToLbs(70)).toBe(154.3);
    expect(lbsToKg(154.3)).toBe(70);
  });

  it('converts cm to inches and feet/inches accurately', () => {
    expect(cmToInches(180)).toBe(70.9);
    expect(inchesToCm(70.9)).toBe(180.1);
    const { feet, inches } = cmToFeetAndInches(180);
    expect(feet).toBe(5);
    expect(inches).toBe(11);
    expect(feetAndInchesToCm(5, 11)).toBe(180);
  });

  it('converts ml to fluid ounces accurately', () => {
    expect(mlToFlOz(1000)).toBe(33.8);
    expect(flOzToMl(33.8)).toBe(1000);
  });

  it('formats numbers with commas', () => {
    expect(formatNumberWithCommas(1234567)).toBe('1,234,567');
  });

  it('returns valid YYYY-MM-DD date string', () => {
    const today = getTodayDateString();
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
