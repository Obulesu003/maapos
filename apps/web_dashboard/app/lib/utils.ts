import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { OutletSettings } from "./api";

/**
 * Standard shadcn/ui utility for class merging
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Enterprise Receipt Helper: Format Order Number
 * Pattern: {PREFIX}-{MM}{YY}{SEQ}-{STOREID}
 * Example: UFC-0226860108
 */
export function formatOrderNumber(
  orderDate: string, 
  sequenceNumber: number, 
  settings?: OutletSettings | null
): string {
  const date = new Date(orderDate);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = String(date.getFullYear()).slice(-2);
  const prefix = settings?.orderNumberPrefix || 'UFC-';
  const storeId = settings?.orderNumberStoreId || '0108';
  
  // Clean prefix to ensure it ends with '-' or not, user preference. 
  // User said "UFC-", so we assume they provide the separator.
  
  return `${prefix}${mm}${yy}${sequenceNumber}${storeId}`;
}

/**
 * Enterprise Receipt Helper: Calculate Inclusive Tax
 * Returns breakdown of Base, Tax, and Total from an inclusive amount.
 */
export function calculateInclusiveTax(amount: number, taxRate: number) {
  // Formula: Base = Total / (1 + Rate/100)
  const base = amount / (1 + taxRate / 100);
  const tax = amount - base;
  
  return {
    base: base,
    tax: tax,
    total: amount
  };
}
