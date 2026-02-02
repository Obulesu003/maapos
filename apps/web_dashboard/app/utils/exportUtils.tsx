'use client';

/**
 * Export analytics data to Excel/CSV format.
 */

interface ExportData {
  headers: string[];
  rows: (string | number)[][];
  filename: string;
}

export function exportToCSV(data: ExportData) {
  // Create CSV content
  const csvContent = [
    data.headers.join(','),
    ...data.rows.map(row => row.map(cell => {
      // Escape cells that contain commas or quotes
      const str = String(cell);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    }).join(','))
  ].join('\n');

  // Create blob and download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${data.filename}_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportSalesReport(salesData: {
  date: string;
  orders: number;
  revenue: number;
  avgOrder: number;
}[]) {
  exportToCSV({
    headers: ['Date', 'Orders', 'Revenue (₹)', 'Avg Order (₹)'],
    rows: salesData.map(row => [row.date, row.orders, row.revenue, row.avgOrder]),
    filename: 'sales_report',
  });
}

export function exportProductReport(products: {
  name: string;
  category: string;
  quantity: number;
  revenue: number;
}[]) {
  exportToCSV({
    headers: ['Product', 'Category', 'Quantity Sold', 'Revenue (₹)'],
    rows: products.map(row => [row.name, row.category, row.quantity, row.revenue]),
    filename: 'product_report',
  });
}

export function exportCustomerReport(customers: {
  name: string;
  phone: string;
  tier: string;
  totalSpent: number;
  visits: number;
}[]) {
  exportToCSV({
    headers: ['Name', 'Phone', 'Tier', 'Total Spent (₹)', 'Visits'],
    rows: customers.map(row => [row.name, row.phone, row.tier, row.totalSpent, row.visits]),
    filename: 'customer_report',
  });
}

export function exportInventoryReport(inventory: {
  name: string;
  category: string;
  currentStock: number;
  unit: string;
  minStock: number;
  status: string;
}[]) {
  exportToCSV({
    headers: ['Item', 'Category', 'Current Stock', 'Unit', 'Min Stock', 'Status'],
    rows: inventory.map(row => [row.name, row.category, row.currentStock, row.unit, row.minStock, row.status]),
    filename: 'inventory_report',
  });
}

// Export button component
export function ExportButton({ onClick, label = 'Export' }: { onClick: () => void; label?: string }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
    >
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
      {label}
    </button>
  );
}
