import { NextRequest, NextResponse } from 'next/server';

// ─────────────────────────────────────────────────────────────────────────────
// Node.js polyfills for browser APIs that pdfjs-dist requires at runtime.
//
// WHY THIS BLOCK RUNS HERE (top-level, before any import):
//   pdfjs-dist is loaded via a dynamic import() below.  The IIFE runs
//   synchronously before that import executes, so by the time pdfjs-dist
//   initialises its module-level code the globals are already in place.
//
// WHY NOT `import pdfjs from 'pdfjs-dist'` AT THE TOP:
//   pdfjs-dist 5.x is pure ESM.  Next.js 14 compiles API routes to CJS.
//   A static import of an ESM-only package from CJS throws ERR_REQUIRE_ESM.
//   The dynamic import() below avoids this; Next.js's webpackIgnore comment
//   tells webpack to leave that import() untouched so Node.js resolves it
//   natively at runtime.
// ─────────────────────────────────────────────────────────────────────────────

(function installPdfjsNodePolyfills() {
  const g = globalThis as any;

  // DOMMatrix — used for coordinate transforms in text content extraction
  if (!g.DOMMatrix) {
    g.DOMMatrix = class DOMMatrix {
      a: number; b: number; c: number; d: number; e: number; f: number;
      constructor(init?: number[] | string) {
        this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0;
        if (Array.isArray(init) && init.length === 6) {
          [this.a, this.b, this.c, this.d, this.e, this.f] = init as number[];
        }
      }
      get m11() { return this.a; } get m12() { return this.b; }
      get m13() { return 0; }     get m14() { return 0; }
      get m21() { return this.c; } get m22() { return this.d; }
      get m23() { return 0; }     get m24() { return 0; }
      get m31() { return 0; }     get m32() { return 0; }
      get m33() { return 1; }     get m34() { return 0; }
      get m41() { return this.e; } get m42() { return this.f; }
      get m43() { return 0; }     get m44() { return 1; }
      transformPoint(p: { x: number; y: number }) {
        return { x: this.a * p.x + this.c * p.y + this.e,
                 y: this.b * p.x + this.d * p.y + this.f, z: 0, w: 1 };
      }
      multiply(m: any): any {
        return new g.DOMMatrix([
          this.a * m.a + this.c * m.b, this.b * m.a + this.d * m.b,
          this.a * m.c + this.c * m.d, this.b * m.c + this.d * m.d,
          this.a * m.e + this.c * m.f + this.e,
          this.b * m.e + this.d * m.f + this.f,
        ]);
      }
      inverse(): any {
        const det = this.a * this.d - this.b * this.c;
        if (det === 0) return new g.DOMMatrix();
        return new g.DOMMatrix([
           this.d / det, -this.b / det,
          -this.c / det,  this.a / det,
          (this.c * this.f - this.d * this.e) / det,
          (this.b * this.e - this.a * this.f) / det,
        ]);
      }
      static fromMatrix(m: any) { return new g.DOMMatrix([m.a,m.b,m.c,m.d,m.e,m.f]); }
    };
  }

  // Path2D — referenced by pdfjs internals; not needed for text extraction
  if (!g.Path2D) {
    g.Path2D = class Path2D {
      constructor(_path?: any) {}
      moveTo() {} lineTo() {} bezierCurveTo() {} quadraticCurveTo() {}
      arc() {} arcTo() {} ellipse() {} rect() {} closePath() {}
      addPath() {}
    };
  }

  // OffscreenCanvas — pdfjs checks for it; stub prevents ReferenceErrors
  if (!g.OffscreenCanvas) {
    g.OffscreenCanvas = class OffscreenCanvas {
      width: number; height: number;
      constructor(w: number, h: number) { this.width = w; this.height = h; }
      getContext() { return null; }
    };
  }

  // ImageData — used in canvas rendering paths; not needed for text-only
  if (!g.ImageData) {
    g.ImageData = class ImageData {
      data: Uint8ClampedArray; width: number; height: number;
      constructor(w: number, h: number) {
        this.width = w; this.height = h;
        this.data = new Uint8ClampedArray(w * h * 4);
      }
    };
  }

  // document — pdfjs reads ownerDocument for font/style operations.
  // A minimal stub prevents ReferenceErrors in non-rendering code paths.
  if (!g.document) {
    g.document = {
      createElement: () => ({ style: {}, width: 0, height: 0, getContext: () => null }),
      createElementNS: () => ({ style: {}, appendChild: () => {} }),
      head: { appendChild: () => {}, removeChild: () => {} },
      body: { appendChild: () => {}, removeChild: () => {} },
      fonts: { ready: Promise.resolve(), load: () => Promise.resolve([]) },
      getElementById: () => null,
    };
  }

  // self — worker scripts reference `self` as the global object (= window in browsers).
  // In Node.js it's undefined; aliasing it to globalThis makes those references safe.
  if (!g.self) g.self = g;

  // window — legacy pdfjs code sometimes reads window.pdfjsWorker after loadScript().
  if (!g.window) g.window = g;
})();

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const buffer = await file.arrayBuffer();
    const items = await parsePDFInvoice(buffer);

    return NextResponse.json({ items });
  } catch (error: any) {
    console.error('parse-invoice error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to parse invoice' },
      { status: 500 },
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface ExtractedItem {
  name: string;
  quantity: number;
  price: number;
  unit: string;
  category: string;
  selected: boolean;
}

/** A single text fragment with its left-edge X position. */
interface Cell { text: string; x: number; }

/** A full row: cells sorted left-to-right. */
type Row = Cell[];

// ─────────────────────────────────────────────────────────────────────────────
// Category / blacklist helpers
// ─────────────────────────────────────────────────────────────────────────────

const SKIP_KEYWORDS = [
  'fssai', 'gstin', 'invoice', 'order id', 'order no', 'date', 'place of supply',
  'taxable value', 'round off', 'cess', 'cgst', 'sgst', 'igst', 'page',
  'signature', 'authorised', 'terms', 'conditions', 'subtotal', 'grand total',
  'amount in words', 'net payable', 'handling charge', 'delivery charge',
  'platform fee', 'convenience fee',
];

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  Vegetables:       ['onion', 'tomato', 'potato', 'chilli', 'lemon', 'ginger', 'garlic',
                     'coriander', 'mint', 'carrot', 'cabbage', 'cucumber', 'lettuce',
                     'beans', 'spinach', 'capsicum', 'brinjal', 'cauliflower', 'peas'],
  Fruits:           ['apple', 'banana', 'mango', 'orange', 'grape', 'watermelon',
                     'papaya', 'pomegranate', 'guava', 'pineapple', 'kiwi'],
  Dairy:            ['milk', 'curd', 'paneer', 'cheese', 'butter', 'ghee', 'cream',
                     'yogurt', 'lassi', 'whey', 'mozzarella'],
  Groceries:        ['rice', 'dal', 'sugar', 'salt', 'oil', 'masala', 'spice', 'flour',
                     'atta', 'maida', 'pulses', 'sooji', 'besan', 'poha', 'vermicelli',
                     'semolina', 'cornflour', 'honey', 'jam', 'ketchup', 'sauce'],
  Beverages:        ['tea', 'coffee', 'juice', 'soda', 'water', 'drink', 'coke', 'pepsi',
                     'sprite', 'cola', 'fizz', 'thums up', 'maaza', 'mirinda',
                     'mountain dew', 'fanta', 'red bull', 'aloha', 'bisleri', 'appy',
                     'paper boat', 'slice', 'coca-cola', 'raw pressery', 'b fizz', 'malt',
                     'energy drink', 'sparkling'],
  Meat:             ['chicken', 'mutton', 'fish', 'egg', 'prawn', 'meat', 'beef', 'pork',
                     'salmon', 'tuna', 'shrimp', 'crab', 'lamb'],
  Packaging:        ['box', 'container', 'bag', 'cover', 'foil', 'packing', 'wrapper',
                     'cling wrap', 'tissue', 'napkin', 'straw'],
  Snacks:           ['maggi', 'noodle', 'pasta', 'chips', 'biscuit', 'cookie', 'snack',
                     'kurkure', 'lays', 'popcorn', 'namkeen', 'wafer', 'cracker'],
  'Personal Care':  ['shampoo', 'soap', 'lotion', 'cream', 'toothpaste', 'brush',
                     'face wash', 'conditioner', 'head & shoulders', 'dove', 'dettol',
                     'sanitizer', 'hand wash', 'body wash'],
  Cleaning:         ['detergent', 'dishwash', 'floor cleaner', 'toilet cleaner', 'vim',
                     'harpic', 'lizol', 'colin', 'phenyl', 'broom', 'mop'],
  'Bread & Bakery': ['bread', 'bun', 'rusk', 'cake', 'muffin', 'croissant', 'pav',
                     'biscuit', 'toast'],
  Frozen:           ['ice cream', 'frozen', 'kulfi', 'gelato'],
};

function guessCategory(name: string): string {
  const lower = name.toLowerCase();
  for (const [cat, keys] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keys.some(k => lower.includes(k))) return cat;
  }
  return 'Other';
}

function isSkipLine(text: string): boolean {
  const lower = text.toLowerCase();
  return SKIP_KEYWORDS.some(k => lower.includes(k));
}

// ─────────────────────────────────────────────────────────────────────────────
// PDF text extraction — returns structured rows with X positions
// ─────────────────────────────────────────────────────────────────────────────

async function extractRows(buffer: ArrayBuffer): Promise<Row[]> {
  // WHY webpackIgnore:
  //   Next.js 14 compiles API routes to CJS.  pdfjs-dist 5.x is pure ESM.
  //   A static import would throw ERR_REQUIRE_ESM at build time.
  //   The webpackIgnore comment makes webpack leave this import() as-is,
  //   so Node.js resolves pdfjs-dist natively at runtime from node_modules.
  //
  // WHY serverComponentsExternalPackages in next.config.js:
  //   Belt-and-suspenders: tells webpack's module graph not to bundle pdfjs-dist
  //   even if a static analysis path somehow reaches it.
  const pdfjs = await import(
    /* webpackIgnore: true */ 'pdfjs-dist/legacy/build/pdf.mjs'
  ) as any;

  // WHY we pre-import the worker and set globalThis.pdfjsWorker:
  //
  //   pdfjs-dist's fake-worker setup (_setupFakeWorkerGlobal) first calls
  //   getMainThreadWorkerMessageHandler(), which reads:
  //     globalThis?.pdfjsWorker?.WorkerMessageHandler
  //   If that value is present it returns immediately — no internal import() call.
  //
  //   If globalThis.pdfjsWorker is NOT set, pdfjs falls back to:
  //     await import(GlobalWorkerOptions.workerSrc)
  //   That import is executed from inside pdfjs-dist's own ESM module and can
  //   fail in serverless environments (wrong resolution context, bundling artefacts,
  //   missing file in the deployment snapshot) → "setting up fake worker failed".
  //
  //   Pre-importing the worker ourselves with webpackIgnore gives Node.js full
  //   control of the resolution (standard node_modules lookup) and exposes the
  //   WorkerMessageHandler directly on globalThis, bypassing the internal import().
  //   This is the documented escape hatch in pdfjs-dist for embedded/SSR use.
  if (!(globalThis as any).pdfjsWorker?.WorkerMessageHandler) {
    const workerMod = await import(
      /* webpackIgnore: true */ 'pdfjs-dist/legacy/build/pdf.worker.mjs'
    ) as any;
    (globalThis as any).pdfjsWorker = {
      WorkerMessageHandler: workerMod.WorkerMessageHandler,
    };
  }

  // WHY these getDocument() options:
  //   - data: ArrayBuffer        → in-memory load, no file:// URL needed
  //   - useSystemFonts: false    → disable system font scanning on the server
  //   - isEvalSupported: false   → don't allow eval() in compiled fonts
  //   - disableFontFace: true    → skip @font-face injection (no DOM needed)
  //   - stopAtErrors: false      → keep going if individual objects are corrupt
  //   - useWorkerFetch: false    → don't use fetch() for CMaps/fonts (no browser)
  //   - isOffscreenCanvasSupported: false → skip OffscreenCanvas code paths
  //   - isImageDecoderSupported: false    → skip ImageDecoder (browser API)
  //   - useWasm: false           → disable WASM paths (not needed for text only)
  //   These options minimise the surface area of browser / Node-21+ APIs that
  //   pdfjs-dist might try to call.  Text extraction (getTextContent) works
  //   fine without any of these features.
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: false,
    isEvalSupported: false,
    disableFontFace: true,
    stopAtErrors: false,
    useWorkerFetch: false,
    isOffscreenCanvasSupported: false,
    isImageDecoderSupported: false,
    useWasm: false,
  });

  const pdf = await loadingTask.promise;
  const allRows: Row[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page    = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    // Group text items by Y coordinate (4-unit tolerance)
    const rowMap = new Map<number, Cell[]>();
    for (const item of content.items as any[]) {
      const rawY = Math.round(item.transform[5]);
      const x    = Math.round(item.transform[4]);
      const text = (item.str as string).trim();
      if (!text) continue;

      let key = rawY;
      for (const existingY of rowMap.keys()) {
        if (Math.abs(existingY - rawY) < 4) { key = existingY; break; }
      }
      if (!rowMap.has(key)) rowMap.set(key, []);
      rowMap.get(key)!.push({ x, text });
    }

    // Sort top-to-bottom (high Y = top in PDF coordinate system)
    const sortedY = Array.from(rowMap.keys()).sort((a, b) => b - a);
    for (const y of sortedY) {
      allRows.push(rowMap.get(y)!.sort((a, b) => a.x - b.x));
    }
  }

  return allRows;
}

// Helper: join all cells in a row into a plain string
function rowText(row: Row): string {
  return row.map(c => c.text).join(' ');
}

// ─────────────────────────────────────────────────────────────────────────────
// PARSER 1: Blinkit / Grofers
// Multi-row items: Sr.no + 3-digit UPC fragment + Name  + 11 price columns
// UPC and name continuation rows appear on separate lines below the main row
// ─────────────────────────────────────────────────────────────────────────────

function parseBlinkitInvoice(rows: Row[]): ExtractedItem[] | null {
  const lines = rows.map(rowText);

  const headerFound = lines.some(l =>
    /sr\.?\s*no/i.test(l) && /upc/i.test(l) && /item\s+desc/i.test(l),
  );
  if (!headerFound) return null;

  const isNumeric = (s: string) => /^\d+(\.\d+)?$/.test(s);
  const items: ExtractedItem[] = [];
  let current: { name: string; qty: number; total: number } | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const tokens = trimmed.split(/\s+/);

    // Main item row: Sr.no(int) UPC_frag(int) Name… [11 numeric cols]
    if (
      tokens.length >= 14 &&
      /^\d+$/.test(tokens[0]) &&
      /^\d+$/.test(tokens[1]) &&
      tokens.slice(-11).every(isNumeric)
    ) {
      if (current) items.push(blinkitBuild(current));
      current = {
        name:  tokens.slice(2, tokens.length - 11).join(' '),
        qty:   parseFloat(tokens[tokens.length - 9]),
        total: parseFloat(tokens[tokens.length - 1]),
      };
      continue;
    }

    // Continuation row: UPC_frag(int) Name_fragment
    if (current && tokens.length >= 2 && /^\d+$/.test(tokens[0])) {
      const rest = tokens.slice(1).join(' ');
      if (/^\(HSN-/.test(rest))            continue; // "(HSN-XXXXX)"
      if (/^\d+\)?$/.test(tokens[1]))      continue; // digits-only / "XXXXX)"
      current.name += ' ' + rest;
    }
  }
  if (current) items.push(blinkitBuild(current));

  return items.length > 0 ? items : null;
}

function blinkitBuild(raw: { name: string; qty: number; total: number }): ExtractedItem {
  let name = raw.name
    .replace(/\(HSN-\s*\d+\)/gi, '')
    .replace(/\(HSN-\s*$/i, '')
    .replace(/^\d+\)/, '')
    .replace(/\s+/g, ' ')
    .trim();
  name = name
    .replace(/\((PET\s+Bottle|Can|Tetra\s+Pak|Bottle|Pouch|Pack[^)]*)\)\s*$/i, '')
    .trim();

  const unit = guessUnit(name);
  return makeItem(name, raw.qty, raw.qty > 0 ? raw.total / raw.qty : raw.total, unit);
}

// ─────────────────────────────────────────────────────────────────────────────
// PARSER 2: Column-position-aware (Amazon, Zepto, Hyperpure, Swiggy, generic)
// Detects ALL columns from the header row then assigns semantic roles,
// so unrelated columns (MRP, GST%, serial#) never pollute name/qty/price.
// ─────────────────────────────────────────────────────────────────────────────

type ColRole = 'serial' | 'name' | 'qty' | 'price' | 'tax' | 'ignore';

interface KnownCol {
  x:    number;
  role: ColRole;
}

const NAME_HEADERS  = ['description', 'item', 'product', 'particular', 'name', 'goods'];
const QTY_HEADERS   = ['qty', 'quantity', 'nos', 'pcs', 'units'];
const SERIAL_HEADERS = ['sr', 's.no', 'sl', 'no.', '#'];
const TAX_HEADERS   = ['cgst', 'sgst', 'igst', 'gst', 'tax', 'cess', 'vat'];
// Price priority: prefer "total" > "amount/final" > "rate/mrp" — rightmost wins ties
const PRICE_TIERS: string[][] = [
  ['total'],
  ['amount', 'net amount', 'net payable', 'selling price', 'sale price', 'final'],
  ['rate', 'price', 'unit price', 'mrp', 'value'],
];

function classifyHeader(text: string): ColRole {
  const lower = text.toLowerCase().replace(/[.\s]+/g, ' ').trim();
  if (SERIAL_HEADERS.some(k => lower === k || lower.startsWith(k + ' '))) return 'serial';
  if (TAX_HEADERS.some(k => lower.includes(k)))                           return 'tax';
  if (NAME_HEADERS.some(k => lower.includes(k)))                          return 'name';
  if (QTY_HEADERS.some(k => lower === k || lower.startsWith(k)))          return 'qty';
  for (const tier of PRICE_TIERS) {
    if (tier.some(k => lower.includes(k)))                                return 'price';
  }
  return 'ignore';
}

function detectAllColumns(rows: Row[]): { headerIdx: number; cols: KnownCol[] } | null {
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const row = rows[i];
    const allCols: KnownCol[] = row.map(c => ({ x: c.x, role: classifyHeader(c.text) }));
    const hasName  = allCols.some(c => c.role === 'name');
    const hasPrice = allCols.some(c => c.role === 'price');

    if (!hasName || !hasPrice) continue;

    // If multiple "price" columns exist, keep highest-priority one
    // (earlier PRICE_TIERS index = higher priority)
    const priceCols = row
      .map(c => ({ x: c.x, tier: PRICE_TIERS.findIndex(t => t.some(k => c.text.toLowerCase().includes(k))) }))
      .filter(c => c.tier >= 0)
      .sort((a, b) => a.tier - b.tier || b.x - a.x); // lower tier first, then rightmost

    const bestPriceX = priceCols[0]?.x ?? -1;

    // Re-label price cols: only the best one keeps 'price', rest become 'ignore'
    const finalCols = allCols.map(c => ({
      x:    c.x,
      role: c.role === 'price' ? (c.x === bestPriceX ? 'price' : 'ignore') : c.role,
    })) as KnownCol[];

    return { headerIdx: i, cols: finalCols };
  }
  return null;
}

/** Find the column whose X is closest to cellX. */
function assignCell(cellX: number, cols: KnownCol[]): ColRole {
  let best = cols[0];
  let bestDist = Math.abs(cellX - best.x);
  for (const col of cols) {
    const d = Math.abs(cellX - col.x);
    if (d < bestDist) { bestDist = d; best = col; }
  }
  return best.role;
}

function parseColumnBasedInvoice(rows: Row[]): ExtractedItem[] | null {
  const detected = detectAllColumns(rows);
  if (!detected) return null;

  const { headerIdx, cols } = detected;
  const items: ExtractedItem[] = [];

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.length === 0) continue;

    let nameParts: string[] = [];
    let qtyText   = '';
    let priceText = '';

    for (const cell of row) {
      const role = assignCell(cell.x, cols);
      if (role === 'name')  nameParts.push(cell.text);
      if (role === 'qty')   qtyText   = cell.text;
      if (role === 'price') priceText = cell.text;
      // serial / tax / ignore → skip
    }

    const name = nameParts.join(' ').replace(/\s+/g, ' ').trim();

    if (!name || name.length < 2)              continue;
    if (isSkipLine(name))                      continue;
    if (/^\d+\.?$/.test(name))                 continue; // row number only
    if (/^(total|subtotal|grand|delivery|platform|convenience)/i.test(name)) continue;

    // Strip leading serial numbers that sneak into the name column
    const cleanName = name.replace(/^\d+\.?\s+/, '').trim();
    if (!cleanName || cleanName.length < 2)    continue;

    const qty   = parseFloat(qtyText.replace(/[^\d.]/g, '')) || 1;
    const price = parseFloat(priceText.replace(/[^0-9.]/g, '')) || 0;
    if (price === 0) continue;

    items.push(makeItem(cleanName, qty, price, guessUnit(cleanName)));
  }

  return items.length > 0 ? items : null;
}

// ─────────────────────────────────────────────────────────────────────────────
// PARSER 3: Generic regex fallback (catches simple local supplier bills)
// ─────────────────────────────────────────────────────────────────────────────

function parseGenericInvoice(rows: Row[]): ExtractedItem[] {
  const items: ExtractedItem[] = [];

  // Patterns: Name … Qty … Price (various layouts)
  const pSerial = /^\d+[\s.]+(.+?)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)$/;
  const pCross  = /^(.+?)\s+(\d+(?:\.\d+)?)\s*(?:x|×|@)\s*₹?\s*(\d+(?:\.\d+)?)$/i;
  const pEnd    = /^(.+?)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)$/;

  for (const row of rows) {
    const line = rowText(row).trim();
    if (!line || line.length < 4) continue;
    if (isSkipLine(line))         continue;

    const m = line.match(pSerial) || line.match(pCross) || line.match(pEnd);
    if (!m) continue;

    const name  = m[1].trim();
    const qty   = parseFloat(m[2]) || 1;
    const price = parseFloat(m[3]) || 0;

    if (!name || name.length < 2) continue;
    if (isSkipLine(name))         continue;

    items.push(makeItem(name, qty, price, guessUnit(name)));
  }

  return items;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

const KG_KEYWORDS  = ['kg', ' g ', 'gm', 'gram', 'ltr', 'litre', 'liter', 'ml', ' l '];
function guessUnit(name: string): string {
  const lower = name.toLowerCase();
  if (KG_KEYWORDS.some(k => lower.includes(k))) return 'kg';
  return 'pc';
}

function makeItem(
  name: string,
  quantity: number,
  price: number,
  unit: string,
): ExtractedItem {
  return {
    name,
    quantity: quantity || 1,
    price:    Math.round(price * 100) / 100,
    unit,
    category: guessCategory(name),
    selected: true,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Main entry point
// ─────────────────────────────────────────────────────────────────────────────

async function parsePDFInvoice(buffer: ArrayBuffer): Promise<ExtractedItem[]> {
  const rows = await extractRows(buffer);

  // 1. Blinkit / Grofers (multi-row items with UPC fragments)
  const blinkit = parseBlinkitInvoice(rows);
  if (blinkit && blinkit.length > 0) return blinkit;

  // 2. Column-position parser (Amazon, Zepto, Hyperpure, Swiggy, most GST invoices)
  const colBased = parseColumnBasedInvoice(rows);
  if (colBased && colBased.length > 0) return colBased;

  // 3. Generic regex fallback (simple local supplier bills)
  const generic = parseGenericInvoice(rows);
  if (generic.length > 0) return generic;

  throw new Error(
    'Could not extract items from this PDF. ' +
    'Please try the Excel format (.xlsx) for better results, ' +
    'or manually enter items.',
  );
}
