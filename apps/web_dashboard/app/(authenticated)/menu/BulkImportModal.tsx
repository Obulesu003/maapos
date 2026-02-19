import { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import * as api from '../../lib/api';
import { Category } from '../../lib/api';
import { useToastActions } from '../../lib/toast-context';

interface BulkImportModalProps {
    categories: Category[];
    onClose: () => void;
    onImportComplete: () => void;
}

interface ParsedRow {
    name: string;
    price: number;
    category: string;
    description?: string;
    isVeg?: boolean | string;
    isAvailable?: boolean | string;
    // Internal validation
    isValid: boolean;
    statusMessage?: string;
    matchedCategoryId?: string;
}

export function BulkImportModal({ categories, onClose, onImportComplete }: BulkImportModalProps) {
    const { success, error: showError } = useToastActions();
    const [file, setFile] = useState<File | null>(null);
    const [parsedData, setParsedData] = useState<ParsedRow[]>([]);
    const [loading, setLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) {
            setFile(selectedFile);
            parseFile(selectedFile);
        }
    };

    const parseFile = async (f: File) => {
        setLoading(true);
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = e.target?.result;
                const workbook = XLSX.read(data, { type: 'binary' });
                const sheetName = workbook.SheetNames[0];
                const sheet = workbook.Sheets[sheetName];
                const jsonData = XLSX.utils.sheet_to_json(sheet) as any[];

                // Process and Validate Data
                const processed: ParsedRow[] = jsonData.map(row => {
                    const name = row['Name'] || row['name'] || '';
                    const price = parseFloat(row['Price'] || row['price'] || '0');
                    const categoryName = row['Category'] || row['category'] || '';
                    const isVegRaw = row['Veg'] || row['IsVeg'] || row['isVeg'];
                    const isVeg = isVegRaw === true || String(isVegRaw).toLowerCase() === 'yes' || String(isVegRaw).toLowerCase() === 'true';

                    // Validation
                    let isValid = true;
                    let statusMessage = '';

                    if (!name) { isValid = false; statusMessage += 'Missing Name. '; }
                    if (!price) { isValid = false; statusMessage += 'Missing Price. '; }

                    // Category Matching
                    const matchedCat = categories.find(c => c.name.toLowerCase() === String(categoryName).toLowerCase().trim());
                    if (!matchedCat && categoryName) {
                        isValid = false;
                        statusMessage += `Category "${categoryName}" not found. `;
                    } else if (!categoryName) {
                        isValid = false;
                        statusMessage += 'Missing Category. ';
                    }

                    return {
                        name,
                        price,
                        category: categoryName,
                        description: row['Description'] || row['description'] || '',
                        isVeg,
                        isValid,
                        statusMessage,
                        matchedCategoryId: matchedCat?.id
                    };
                });

                setParsedData(processed);
            } catch (err) {
                console.error("Parse Error", err);
                showError("Failed to parse file. Please check format.");
            } finally {
                setLoading(false);
            }
        };
        reader.readAsBinaryString(f);
    };

    const handleImport = async () => {
        const validRows = parsedData.filter(d => d.isValid);
        if (validRows.length === 0) return;

        setLoading(true);
        try {
            const payload = validRows.map(row => ({
                name: row.name,
                price: row.price,
                categoryId: row.matchedCategoryId!,
                description: row.description,
                isVeg: Boolean(row.isVeg),
                isAvailable: true // Default to true for bulk import
            }));

            await api.bulkCreateProducts(payload);
            success(`Successfully imported ${validRows.length} items`);
            onImportComplete();
            onClose();
        } catch (err) {
            console.error("Import Error", err);
            showError("Failed to import items");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh]">
                <div className="p-6 border-b border-slate-700 flex justify-between items-center">
                    <div>
                        <h2 className="text-xl font-bold text-white">Bulk Import from File</h2>
                        <p className="text-sm text-slate-400">Supported formats: .xlsx, .csv</p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl">&times;</button>
                </div>

                <div className="p-6 border-b border-slate-700 bg-slate-800/50">
                    <input
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        className="block w-full text-sm text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-500/10 file:text-indigo-400 hover:file:bg-indigo-500/20 cursor-pointer"
                    />
                    <p className="text-xs text-slate-500 mt-2">
                        Columns required: <strong>Name, Price, Category</strong>. Optional: Description, Veg (yes/no).
                    </p>
                </div>

                <div className="flex-1 overflow-y-auto p-0">
                    {parsedData.length > 0 ? (
                        <table className="w-full text-sm text-left text-slate-300">
                            <thead className="bg-slate-950 text-slate-400 sticky top-0 shadow-sm">
                                <tr>
                                    <th className="p-3">Status</th>
                                    <th className="p-3">Name</th>
                                    <th className="p-3">Price</th>
                                    <th className="p-3">Category (Mapped)</th>
                                    <th className="p-3">Veg</th>
                                    <th className="p-3">Description</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                                {parsedData.map((row, idx) => (
                                    <tr key={idx} className={row.isValid ? 'hover:bg-slate-800/50' : 'bg-red-900/10 hover:bg-red-900/20'}>
                                        <td className="p-3">
                                            {row.isValid ? <span className="text-green-400">Ready</span> : <span className="text-red-400 px-2 py-1 bg-red-900/50 rounded text-xs">{row.statusMessage}</span>}
                                        </td>
                                        <td className="p-3 font-medium text-white">{row.name}</td>
                                        <td className="p-3">₹{row.price}</td>
                                        <td className="p-3">
                                            {row.category}
                                            {row.matchedCategoryId && <span className="text-green-500 ml-1">✓</span>}
                                        </td>
                                        <td className="p-3">{row.isVeg ? '🥬' : '🍗'}</td>
                                        <td className="p-3 text-slate-500 truncate max-w-[150px]">{row.description}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <div className="flex items-center justify-center h-48 text-slate-500 flex-col gap-2">
                            <div className="text-4xl opacity-50">📂</div>
                            <p>Upload a file to see preview</p>
                        </div>
                    )}
                </div>

                <div className="p-6 border-t border-slate-700 flex justify-between items-center bg-slate-900">
                    <div className="text-sm text-slate-400">
                        {parsedData.length > 0 && (
                            <span>Found {parsedData.length} rows. <span className="text-green-400">{parsedData.filter(d => d.isValid).length} valid</span> to import.</span>
                        )}
                    </div>
                    <div className="flex gap-3">
                        <button onClick={onClose} className="px-4 py-2 text-slate-400 hover:text-white">Cancel</button>
                        <button
                            onClick={handleImport}
                            disabled={loading || parsedData.filter(d => d.isValid).length === 0}
                            className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Import Valid Items
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
