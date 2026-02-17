/**
 * ESC/POS Encoder — Pure TypeScript, no native dependencies.
 *
 * Converts ReceiptData and KOT order data into ESC/POS byte arrays
 * suitable for thermal printers over Bluetooth, USB, or network.
 */

import type { ReceiptData } from '../print-service';

// ---------------------------------------------------------------------------
// Paper width presets
// ---------------------------------------------------------------------------

export type PaperWidth = '80mm' | '58mm';

const CHARS_PER_LINE: Record<PaperWidth, number> = {
  '80mm': 48,
  '58mm': 32,
};

// ---------------------------------------------------------------------------
// ESC/POS command constants
// ---------------------------------------------------------------------------

/** ESC @ — Initialize printer */
const CMD_INIT = new Uint8Array([0x1b, 0x40]);

/** ESC a n — Set alignment (0=left, 1=center, 2=right) */
const align = (n: 0 | 1 | 2): Uint8Array => new Uint8Array([0x1b, 0x61, n]);

/** ESC E n — Bold on (1) / off (0) */
const bold = (on: boolean): Uint8Array => new Uint8Array([0x1b, 0x45, on ? 1 : 0]);

/** GS ! n — Character size. Bits 0-3 = width, 4-7 = height. 0x00=normal, 0x11=double both */
const charSize = (n: number): Uint8Array => new Uint8Array([0x1d, 0x21, n]);

/** ESC d n — Feed n lines */
const feedLines = (n: number): Uint8Array => new Uint8Array([0x1b, 0x64, n]);

/** GS V m — Paper cut (m=66 for partial cut) */
const CUT_PAPER = new Uint8Array([0x1d, 0x56, 66]);

// Size presets
const SIZE_NORMAL = charSize(0x00);
const SIZE_DOUBLE = charSize(0x11); // double width + double height
const SIZE_DOUBLE_HEIGHT = charSize(0x10);

const ALIGN_LEFT = align(0);
const ALIGN_CENTER = align(1);
const ALIGN_RIGHT = align(2);

const BOLD_ON = bold(true);
const BOLD_OFF = bold(false);

// ---------------------------------------------------------------------------
// QR code ESC/POS commands  (GS ( k)
// ---------------------------------------------------------------------------

/**
 * Encode a QR code using ESC/POS GS ( k sub-commands.
 *
 * Steps (per Epson TM specification):
 *   1. Select model (model 2)
 *   2. Set module size (dot size)
 *   3. Set error correction level (L=48, M=49, Q=50, H=51)
 *   4. Store data
 *   5. Print stored data
 */
function encodeQRCode(data: string, moduleSize = 6): Uint8Array {
  const encoder = new TextEncoder();
  const dataBytes = encoder.encode(data);

  // Function 165: Select QR model — model 2
  const selectModel = new Uint8Array([0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00]);

  // Function 167: Set module size
  const setSize = new Uint8Array([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, moduleSize]);

  // Function 169: Set error correction level (M = 49)
  const setErrorCorrection = new Uint8Array([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 49]);

  // Function 180: Store data — pL pH = (dataLen + 3) low/high
  const storeLen = dataBytes.length + 3;
  const pL = storeLen & 0xff;
  const pH = (storeLen >> 8) & 0xff;
  const storeHeader = new Uint8Array([0x1d, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30]);
  const storeData = concatBytes(storeHeader, dataBytes);

  // Function 181: Print stored QR data
  const printQR = new Uint8Array([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30]);

  return concatBytes(selectModel, setSize, setErrorCorrection, storeData, printQR);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Concatenate multiple Uint8Arrays */
function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const totalLen = arrays.reduce((sum, a) => sum + a.length, 0);
  const result = new Uint8Array(totalLen);
  let offset = 0;
  for (const a of arrays) {
    result.set(a, offset);
    offset += a.length;
  }
  return result;
}

/** Encode a string as bytes (Latin-1 / CP437 compatible ASCII subset) */
function textBytes(text: string): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(text);
}

/** Newline */
const LF = new Uint8Array([0x0a]);

/** Generate a dashed separator line */
export function dashedLine(paperWidth: PaperWidth = '80mm'): string {
  const cols = CHARS_PER_LINE[paperWidth];
  return '-'.repeat(cols);
}

/**
 * Format an item line: "qty x name" on left, price right-aligned.
 * Example for 48 cols: "2x Masala Dosa                        240.00"
 */
function formatItemLine(
  qty: number,
  name: string,
  price: number,
  cols: number,
): string {
  const left = `${qty}x ${name}`;
  const right = price.toFixed(2);
  const gap = cols - left.length - right.length;
  if (gap < 1) {
    // Name is too long — truncate
    const maxName = cols - right.length - `${qty}x `.length - 1;
    const truncated = name.slice(0, maxName);
    const newLeft = `${qty}x ${truncated}`;
    return newLeft + ' '.repeat(cols - newLeft.length - right.length) + right;
  }
  return left + ' '.repeat(gap) + right;
}

/**
 * Format a totals line: label left, amount right.
 * Example: "Subtotal:                              480.00"
 */
function formatTotalLine(label: string, amount: number | string, cols: number): string {
  const right = typeof amount === 'number' ? amount.toFixed(2) : amount;
  const gap = cols - label.length - right.length;
  if (gap < 1) return label + ' ' + right;
  return label + ' '.repeat(gap) + right;
}

// ---------------------------------------------------------------------------
// KOTData interface
// ---------------------------------------------------------------------------

export interface KOTItem {
  productName: string;
  quantity: number;
  modifiers?: Array<string | { name: string }>;
  notes?: string;
  station?: string;
}

export interface KOTData {
  restaurantName?: string;
  orderNumber: string | number;
  tableNumber?: string | number;
  createdAt?: string | Date;
  priority?: 'normal' | 'high' | 'low' | string;
  items: KOTItem[];
}

// ---------------------------------------------------------------------------
// encodeReceipt
// ---------------------------------------------------------------------------

export function encodeReceipt(
  data: ReceiptData & { menuLinkUrl?: string },
  paperWidth: PaperWidth = '80mm',
): Uint8Array {
  const cols = CHARS_PER_LINE[paperWidth];
  const parts: Uint8Array[] = [];

  const push = (...chunks: Uint8Array[]) => {
    for (const c of chunks) parts.push(c);
  };
  const line = (text: string) => push(textBytes(text), LF);

  // Initialize
  push(CMD_INIT);

  // ----- Header: restaurant name (center, bold, double size) -----
  push(ALIGN_CENTER, BOLD_ON, SIZE_DOUBLE);
  line(data.restaurantName);
  push(SIZE_NORMAL, BOLD_OFF);

  // Address & phone
  if (data.address) line(data.address);
  if (data.phone) line(`Tel: ${data.phone}`);
  push(ALIGN_LEFT);

  // Separator
  line(dashedLine(paperWidth));

  // ----- Order meta (left aligned) -----
  line(`Order #: ${data.orderNumber}`);
  line(`Date: ${data.date}`);
  if (data.table) line(`Table: ${data.table}`);
  line(`Type: ${data.type}`);
  if (data.customerName) line(`Customer: ${data.customerName}`);

  // Separator
  line(dashedLine(paperWidth));

  // ----- Items table -----
  for (const item of data.items) {
    line(formatItemLine(item.quantity, item.name, item.total, cols));
  }

  // Separator
  line(dashedLine(paperWidth));

  // ----- Totals (right aligned prices) -----
  push(ALIGN_LEFT);
  line(formatTotalLine('Subtotal:', data.subtotal, cols));
  if (data.tax > 0) {
    line(formatTotalLine('Tax:', data.tax, cols));
  }
  if (data.discount > 0) {
    line(formatTotalLine('Discount:', -data.discount, cols));
  }

  // Total — bold, double size
  push(BOLD_ON, SIZE_DOUBLE);
  line(formatTotalLine('TOTAL:', data.total, cols));
  push(SIZE_NORMAL, BOLD_OFF);

  // Separator
  line(dashedLine(paperWidth));

  // ----- Regulatory numbers -----
  push(ALIGN_CENTER);
  if (data.gstIn) line(`GSTIN: ${data.gstIn}`);
  if (data.fssaiNumber) line(`FSSAI: ${data.fssaiNumber}`);

  // ----- Payment method -----
  if (data.paymentMethod) {
    line(`Paid via: ${data.paymentMethod}`);
  }

  // ----- Thank you footer -----
  line('');
  line(`Thank you for visiting ${data.restaurantName}!`);

  // ----- QR code (if menu URL provided) -----
  if (data.menuLinkUrl) {
    push(feedLines(1));
    push(ALIGN_CENTER);
    push(encodeQRCode(data.menuLinkUrl));
    push(LF);
  }

  // Feed and cut
  push(ALIGN_LEFT);
  push(feedLines(4));
  push(CUT_PAPER);

  return concatBytes(...parts);
}

// ---------------------------------------------------------------------------
// encodeKOT
// ---------------------------------------------------------------------------

export function encodeKOT(
  data: KOTData,
  paperWidth: PaperWidth = '80mm',
): Uint8Array {
  const parts: Uint8Array[] = [];

  const push = (...chunks: Uint8Array[]) => {
    for (const c of chunks) parts.push(c);
  };
  const line = (text: string) => push(textBytes(text), LF);

  // Initialize
  push(CMD_INIT);

  // ----- Header -----
  push(ALIGN_CENTER);

  // Restaurant name (bold)
  if (data.restaurantName) {
    push(BOLD_ON);
    line(data.restaurantName);
    push(BOLD_OFF);
  }

  // "KOT" — double size, bold
  push(BOLD_ON, SIZE_DOUBLE);
  line('KOT');
  push(SIZE_NORMAL, BOLD_OFF);

  // Subtitle
  line('Kitchen Order Ticket');

  // Separator
  line(dashedLine(paperWidth));

  // ----- Order info (left aligned) -----
  push(ALIGN_LEFT);
  line(`Order #: ${data.orderNumber}`);
  if (data.tableNumber) line(`Table: ${data.tableNumber}`);

  // Date/time
  const ts = data.createdAt ? new Date(data.createdAt) : new Date();
  line(`Date: ${ts.toLocaleDateString()}  ${ts.toLocaleTimeString()}`);

  // Item count
  const totalItems = data.items.reduce((sum, i) => sum + (i.quantity || 1), 0);
  line(`Items: ${totalItems}`);

  // Separator
  line(dashedLine(paperWidth));

  // ----- Items -----
  for (const item of data.items) {
    // Item line: bold "2x Item Name"
    push(BOLD_ON);
    line(`${item.quantity}x ${item.productName}`);
    push(BOLD_OFF);

    // Modifiers — indented
    if (item.modifiers && item.modifiers.length > 0) {
      const modNames = item.modifiers.map((m) =>
        typeof m === 'string' ? m : m.name,
      );
      line(`  + ${modNames.join(', ')}`);
    }

    // Notes — indented, italic marker
    if (item.notes) {
      line(`  ** ${item.notes}`);
    }
  }

  // Separator
  line(dashedLine(paperWidth));

  // ----- Priority (if not normal) -----
  if (data.priority && data.priority !== 'normal') {
    push(ALIGN_CENTER, BOLD_ON, SIZE_DOUBLE_HEIGHT);
    line(`Priority: ${data.priority.toUpperCase()}`);
    push(SIZE_NORMAL, BOLD_OFF);
  }

  // Feed and cut
  push(ALIGN_LEFT);
  push(feedLines(4));
  push(CUT_PAPER);

  return concatBytes(...parts);
}

// ---------------------------------------------------------------------------
// Re-exports for testing / direct use of primitives
// ---------------------------------------------------------------------------

export {
  CMD_INIT,
  CUT_PAPER,
  SIZE_NORMAL,
  SIZE_DOUBLE,
  SIZE_DOUBLE_HEIGHT,
  ALIGN_LEFT,
  ALIGN_CENTER,
  ALIGN_RIGHT,
  BOLD_ON,
  BOLD_OFF,
  align,
  bold,
  charSize,
  feedLines,
  encodeQRCode,
  concatBytes,
  textBytes,
  formatItemLine,
  formatTotalLine,
  CHARS_PER_LINE,
};
