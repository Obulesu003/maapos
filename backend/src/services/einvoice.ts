/**
 * GST E-Invoicing Service
 * Generate IRN (Invoice Reference Number) compliant invoices
 * Based on Indian GST e-invoice standards
 */

import * as crypto from 'crypto';
import { z } from 'zod';

// E-Invoice Schema (simplified version of GOI spec)
const EInvoiceSchema = z.object({
  // Transaction Details
  supplierGstin: z.string().length(15),
  supplierName: z.string(),
  supplierAddress: z.string(),
  
  // Document Details
  invoiceNumber: z.string(),
  invoiceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  invoiceType: z.enum(['B2B', 'B2C', 'EXPORT', 'SEZ']),
  
  // Buyer Details (optional for B2C)
  buyerGstin: z.string().length(15).optional(),
  buyerName: z.string().optional(),
  buyerAddress: z.string().optional(),
  
  // Item Details
  items: z.array(z.object({
    name: z.string(),
    hsnCode: z.string().min(4).max(8),
    quantity: z.number(),
    unit: z.string(),
    unitPrice: z.number(),
    discount: z.number().default(0),
    taxableValue: z.number(),
    cgstRate: z.number().default(2.5),
    sgstRate: z.number().default(2.5),
    igstRate: z.number().default(0),
    cessRate: z.number().default(0),
  })),
  
  // Value Details
  totalTaxableValue: z.number(),
  totalCgst: z.number(),
  totalSgst: z.number(),
  totalIgst: z.number(),
  totalCess: z.number().default(0),
  totalInvoiceValue: z.number(),
  
  // Additional
  reverseCharge: z.boolean().default(false),
  placeOfSupply: z.string().length(2), // State code
});

type EInvoiceData = z.infer<typeof EInvoiceSchema>;

// IRN Generator (mock - real implementation requires NIC API)
export class EInvoiceService {
  private nicApiUrl = process.env.NIC_EINVOICE_URL || 'https://einvoice1.gst.gov.in';
  private gstin: string;
  
  constructor(gstin: string) {
    this.gstin = gstin;
  }

  /**
   * Generate e-invoice and get IRN from NIC
   */
  async generateEInvoice(orderData: any): Promise<EInvoiceResult> {
    // 1. Prepare invoice data
    const invoiceData = this.prepareInvoiceData(orderData);
    
    // 2. Validate against schema
    const validation = EInvoiceSchema.safeParse(invoiceData);
    if (!validation.success) {
      return {
        success: false,
        error: 'Validation failed',
        details: validation.error.flatten(),
      };
    }
    
    // 3. Generate JSON for NIC API
    const invoiceJson = this.generateInvoiceJson(validation.data);
    
    // 4. Generate hash (for signing)
    const hash = this.generateHash(invoiceJson);
    
    // 5. In production: Call NIC API
    // For demo: Generate mock IRN
    const mockIrn = this.generateMockIrn(invoiceData.invoiceNumber);
    const mockAckNo = `1${Date.now()}`;
    const mockAckDate = new Date().toISOString();
    
    // 6. Generate QR code data
    const qrData = this.generateQrData({
      irn: mockIrn,
      invoiceNumber: invoiceData.invoiceNumber,
      invoiceDate: invoiceData.invoiceDate,
      gstin: this.gstin,
      total: invoiceData.totalInvoiceValue,
    });
    
    return {
      success: true,
      irn: mockIrn,
      ackNo: mockAckNo,
      ackDate: mockAckDate,
      signedInvoice: invoiceJson,
      signedQrCode: qrData,
    };
  }

  /**
   * Prepare invoice data from order
   */
  private prepareInvoiceData(orderData: any): EInvoiceData {
    const items = orderData.items.map((item: any) => {
      const taxableValue = item.unitPrice * item.quantity - (item.discount || 0);
      const cgstAmount = taxableValue * 0.025;
      const sgstAmount = taxableValue * 0.025;
      
      return {
        name: item.productName,
        hsnCode: item.hsnCode || '996331', // Restaurant services
        quantity: item.quantity,
        unit: 'NOS',
        unitPrice: item.unitPrice,
        discount: item.discount || 0,
        taxableValue,
        cgstRate: 2.5,
        sgstRate: 2.5,
        igstRate: 0,
        cessRate: 0,
      };
    });

    const totalTaxableValue = items.reduce((sum: number, i: any) => sum + i.taxableValue, 0);
    const totalCgst = totalTaxableValue * 0.025;
    const totalSgst = totalTaxableValue * 0.025;

    return {
      supplierGstin: this.gstin,
      supplierName: orderData.outletName || 'MAA Restaurant',
      supplierAddress: orderData.outletAddress || 'Central India',
      
      invoiceNumber: `INV-${orderData.orderNumber}`,
      invoiceDate: new Date().toISOString().split('T')[0],
      invoiceType: orderData.customerGstin ? 'B2B' : 'B2C',
      
      buyerGstin: orderData.customerGstin,
      buyerName: orderData.customerName,
      buyerAddress: orderData.customerAddress,
      
      items,
      
      totalTaxableValue,
      totalCgst,
      totalSgst,
      totalIgst: 0,
      totalCess: 0,
      totalInvoiceValue: totalTaxableValue + totalCgst + totalSgst,
      
      reverseCharge: false,
      placeOfSupply: '22', // Madhya Pradesh
    };
  }

  /**
   * Generate JSON in NIC format
   */
  private generateInvoiceJson(data: EInvoiceData): string {
    // Simplified - actual format is more complex
    return JSON.stringify({
      Version: '1.1',
      TranDtls: {
        TaxSch: 'GST',
        SupTyp: data.invoiceType,
        RegRev: data.reverseCharge ? 'Y' : 'N',
      },
      DocDtls: {
        Typ: 'INV',
        No: data.invoiceNumber,
        Dt: data.invoiceDate.split('-').reverse().join('/'),
      },
      SellerDtls: {
        Gstin: data.supplierGstin,
        LglNm: data.supplierName,
        Addr1: data.supplierAddress,
        Loc: 'Indore',
        Pin: 452001,
        Stcd: '23',
      },
      ItemList: data.items.map((item, idx) => ({
        SlNo: idx + 1,
        PrdDesc: item.name,
        HsnCd: item.hsnCode,
        Qty: item.quantity,
        Unit: item.unit,
        UnitPrice: item.unitPrice,
        TotAmt: item.taxableValue + (item.taxableValue * 0.05),
        AssAmt: item.taxableValue,
        CgstRt: item.cgstRate,
        SgstRt: item.sgstRate,
      })),
      ValDtls: {
        AssVal: data.totalTaxableValue,
        CgstVal: data.totalCgst,
        SgstVal: data.totalSgst,
        IgstVal: data.totalIgst,
        TotInvVal: data.totalInvoiceValue,
      },
    });
  }

  /**
   * Generate SHA256 hash
   */
  private generateHash(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * Generate mock IRN (64 char hash)
   */
  private generateMockIrn(invoiceNumber: string): string {
    const data = `${this.gstin}|${invoiceNumber}|${Date.now()}`;
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * Generate QR code data
   */
  private generateQrData(params: any): string {
    // Simplified - actual QR contains signed JWT
    return Buffer.from(JSON.stringify(params)).toString('base64');
  }

  /**
   * Cancel e-invoice
   */
  async cancelEInvoice(irn: string, reason: string): Promise<{ success: boolean }> {
    // In production: Call NIC API to cancel
    console.log(`[E-INVOICE] Cancelling IRN: ${irn}, Reason: ${reason}`);
    return { success: true };
  }
}

interface EInvoiceResult {
  success: boolean;
  irn?: string;
  ackNo?: string;
  ackDate?: string;
  signedInvoice?: string;
  signedQrCode?: string;
  error?: string;
  details?: any;
}

export { EInvoiceSchema, type EInvoiceData, type EInvoiceResult };
