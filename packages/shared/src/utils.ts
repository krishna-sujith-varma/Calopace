/**
 * Calopace Shared Utilities (Unit Conversion & Formatting)
 */

export function kgToLbs(kg: number): number {
  return parseFloat((kg * 2.20462).toFixed(1));
}

export function lbsToKg(lbs: number): number {
  return parseFloat((lbs / 2.20462).toFixed(1));
}

export function cmToInches(cm: number): number {
  return parseFloat((cm / 2.54).toFixed(1));
}

export function inchesToCm(inches: number): number {
  return parseFloat((inches * 2.54).toFixed(1));
}

export function cmToFeetAndInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return { feet, inches };
}

export function feetAndInchesToCm(feet: number, inches: number): number {
  return Math.round((feet * 12 + inches) * 2.54);
}

export function mlToFlOz(ml: number): number {
  return parseFloat((ml / 29.5735).toFixed(1));
}

export function flOzToMl(flOz: number): number {
  return Math.round(flOz * 29.5735);
}

export function formatNumberWithCommas(val: number): string {
  return val.toLocaleString('en-US');
}

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
