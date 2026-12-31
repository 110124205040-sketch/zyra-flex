import { useEffect, useMemo, useState } from 'react';
import { Download, History, Minus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useErp } from '../store/ErpContext';
import type { Product } from '../types/erp';
import { addDaysISO, downloadCSV, formatCurrency, formatDate, formatNumber, todayISO } from '../utils/format';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  EmptyState,
  inputClass,
  KpiCard,
  labelClass,
  Modal,
  SegmentedTabs,
  StatusLabel,
} from '../components/ui/Primitives';

export function InventoryPage() {
  const {
    state,
    addProduct,
    updateProduct,
    adjustStock,
    deleteProduct,
    addPurchaseOrder,
    quickCreateTarget,
    setQuickCreateTarget,
    pushToast,
  } = useErp();

  const [view, setView] = useState<'catalog' | 'movements'>('catalog');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | Product['status']>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  // New SKU form
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Controllers');
  const [description, setDescription] = useState('');
  const [unitPrice, setUnitPrice] = useState(490);
  const [costPrice, setCostPrice] = useState(240);
  const [stock, setStock] = useState(25);
  const [reorderLevel, setReorderLevel] = useState(10);
  const [warehouse, setWarehouse] = useState('San Francisco Hub');
  const [supplierId, setSupplierId] = useState(state.vendors[0]?.id || '');

  // Edit SKU form
  const [eSku, setESku] = useState('');
  const [eName, setEName] = useState('');
  const [eCategory, setECategory] = useState('Controllers');
  const [eDescription, setEDescription] = useState('');
  const [eUnitPrice, setEUnitPrice] = useState(0);
  const [eCostPrice, setECostPrice] = useState(0);
  const [eReorder, setEReorder] = useState(10);
  const [eWarehouse, setEWarehouse] = useState('San Francisco Hub');
  const [eSupplierId, setESupplierId] = useState('');

  useEffect(() => {
    if (quickCreateTarget === 'product') {
      setView('catalog');
      setCreateOpen(true);
      setQuickCreateTarget(null);
    }
  }, [quickCreateTarget, setQuickCreateTarget]);

  const currency = state.settings.currency;
  const dateFmt = state.settings.dateFormat;

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(state.products.map((p) => p.category)))],
    [state.products],
  );

  const summary = useMemo(() => {
    const totalUnits = state.products.reduce((s, p) => s + p.stock, 0);
    const stockValue = state.products.reduce((s, p) => s + p.stock * p.costPrice, 0);
    const retailValue = state.products.reduce((s, p) => s + p.stock * p.unitPrice, 0);
    const lowStock = state.products.filter((p) => p.status !== 'In Stock').length;
    return { totalUnits, stockValue, retailValue, lowStock };
  }, [state.products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.warehouse.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q)
      );
    });
  }, [state.products, search, statusFilter, categoryFilter]);

  const filteredMovements = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return state.stockMovements;
    return state.stockMovements.filter(
      (m) =>
        m.productName.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q) ||
        m.reason.toLowerCase().includes(q) ||
        m.user.toLowerCase().includes(q),
    );
  }, [state.stockMovements, search]);

  const openEdit = (p: Product) => {
    setEditing(p);
    setESku(p.sku);
    setEName(p.name);
    setECategory(p.category);
    setEDescription(p.description);
    setEUnitPrice(p.unitPrice);
    setECostPrice(p.costPrice);
    setEReorder(p.reorderLevel);
    setEWarehouse(p.warehouse);
    setESupplierId(p.supplierId);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const vendor = state.vendors.find((v) => v.id === supplierId);
    addProduct({
      sku: sku.trim().toUpperCase(),
      name: name.trim(),
      category,
      description: description.trim() || `${category} inventory item`,
      unitPrice: Number(unitPrice),
      costPrice: Number(costPrice),
      stock: Number(stock),
      reorderLevel: Number(reorderLevel),
      warehouse,
      supplierId: vendor?.id || '',
      supplierName: vendor?.name || 'Unassigned',
    });
    setCreateOpen(false);
    setSku('');
    setName('');
    setDescription('');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const vendor = state.vendors.find((v) => v.id === eSupplierId);
    updateProduct(editing.id, {
      sku: eSku.trim().toUpperCase(),
      name: eName.trim(),
      category: eCategory,
      description: eDescription.trim(),
      unitPrice: Number(eUnitPrice),
      costPrice: Number(eCostPrice),
      reorderLevel: Number(eReorder),
      warehouse: eWarehouse,
      supplierId: vendor?.id || editing.supplierId,
      supplierName: vendor?.name || editing.supplierName,
    });
    setEditing(null);
  };

  const handleReorder = (p: Product) => {
    const qty = Math.max(p.reorderLevel * 2 - p.stock, 15);
    addPurchaseOrder({
      vendorId: p.supplierId,
      vendorName: p.supplierName,
      date: todayISO(),
      expectedDate: addDaysISO(7),
      status: 'Ordered',
      items: [{ productId: p.id, productName: p.name, sku: p.sku, quantity: qty, unitCost: p.costPrice }],
      total: qty * p.costPrice,
      notes: `Restock from Inventory catalog (${p.sku}).`,
    });
  };

  const handleExport = () => {
    if (view === 'movements') {
      downloadCSV(
        'zyra-stock-movements.csv',
        ['ID', 'Date', 'SKU', 'Product', 'Delta', 'New Stock', 'Reason', 'User'],
        filteredMovements.map((m) => [m.id, m.date, m.sku, m.productName, m.delta, m.newStock, m.reason, m.user]),
      );
      pushToast({ type: 'success', title: 'Exported stock movement history CSV' });
      return;
    }
    downloadCSV(
      'zyra-inventory.csv',
      ['SKU', 'Name', 'Category', 'Warehouse', 'Supplier', 'Stock', 'Reorder Level', 'Cost', 'Unit Price', 'Status'],
      filtered.map((p) => [p.sku, p.name, p.category, p.warehouse, p.supplierName, p.stock, p.reorderLevel, p.costPrice, p.unitPrice, p.status]),
    );
    pushToast({ type: 'success', title: 'Exported inventory catalog CSV' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Inventory & Products
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor warehouse stock levels, edit product details, trigger supplier reorders, and review movement history.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setView(view === 'catalog' ? 'movements' : 'catalog')}
            className={btnSecondaryClass}
          >
            <History className="h-3.5 w-3.5" />
            {view === 'catalog' ? `Movement Log (${state.stockMovements.length})` : 'Back to Catalog'}
          </button>
          <button type="button" onClick={handleExport} className={btnSecondaryClass}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button type="button" onClick={() => setCreateOpen(true)} className={btnPrimaryClass}>
            <Plus className="h-3.5 w-3.5" />
            Add Product
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total Active SKUs" value={String(state.products.length)} meta={`${formatNumber(summary.totalUnits)} units on hand`} />
        <KpiCard label="Inventory Cost Value" value={formatCurrency(summary.stockValue, currency)} meta="Weighted unit cost basis" />
        <KpiCard label="Retail Stock Value" value={formatCurrency(summary.retailValue, currency)} meta="Projected gross sell-through" />
        <KpiCard
          label="Low / Out of Stock"
          value={String(summary.lowStock)}
          meta="SKUs needing replenishment"
          positive={summary.lowStock === 0}
        />
      </div>

      {view === 'catalog' ? (
        <>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <SegmentedTabs
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'All', label: 'All SKUs', count: state.products.length },
                { value: 'In Stock', label: 'In Stock', count: state.products.filter((p) => p.status === 'In Stock').length },
                { value: 'Low Stock', label: 'Low Stock', count: state.products.filter((p) => p.status === 'Low Stock').length },
                { value: 'Out of Stock', label: 'Out of Stock', count: state.products.filter((p) => p.status === 'Out of Stock').length },
              ]}
            />
            <div className="flex items-center gap-2.5">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-[var(--zyra-accent)] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search SKU or product..."
                  className={`${inputClass} pl-9`}
                />
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No products match filters"
              description="Clear the search filter or add a new SKU to the catalog."
              actionLabel="Add Product"
              onAction={() => setCreateOpen(true)}
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                      <th className="px-5 py-3">Product / SKU</th>
                      <th className="px-4 py-3">Warehouse</th>
                      <th className="px-4 py-3">Stock Level</th>
                      <th className="px-4 py-3 text-right">Cost</th>
                      <th className="px-4 py-3 text-right">Price</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filtered.map((prod) => {
                      const pct = Math.min(100, Math.round((prod.stock / Math.max(prod.reorderLevel * 3, 1)) * 100));
                      const barColor =
                        prod.status === 'Out of Stock'
                          ? 'bg-red-500'
                          : prod.status === 'Low Stock'
                            ? 'bg-amber-500'
                            : 'bg-emerald-600';
                      return (
                        <tr key={prod.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-5 py-3.5">
                            <div className="font-medium text-slate-900 dark:text-slate-100">{prod.name}</div>
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-mono">{prod.sku}</span>
                              <span aria-hidden="true"> · </span>
                              <span>{prod.category}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                            <div>{prod.warehouse}</div>
                            <div className="text-slate-400 dark:text-slate-500">{prod.supplierName}</div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => adjustStock(prod.id, -1)}
                                aria-label={`Decrease stock for ${prod.name}`}
                                className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:hover:bg-slate-800"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-9 text-center font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                {prod.stock}
                              </span>
                              <button
                                type="button"
                                onClick={() => adjustStock(prod.id, 1)}
                                aria-label={`Increase stock for ${prod.name}`}
                                className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:hover:bg-slate-800"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            {formatCurrency(prod.costPrice, currency)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs font-medium text-slate-900 tabular-nums dark:text-slate-100">
                            {formatCurrency(prod.unitPrice, currency)}
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusLabel status={prod.status} />
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleReorder(prod)}
                                className="rounded-md px-2 py-1 text-xs font-medium text-accent hover:bg-accent-soft cursor-pointer"
                              >
                                Order PO
                              </button>
                              <button
                                type="button"
                                onClick={() => openEdit(prod)}
                                aria-label={`Edit ${prod.name}`}
                                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-accent cursor-pointer dark:hover:bg-slate-800"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(prod)}
                                aria-label={`Delete ${prod.name}`}
                                className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, reason, user..."
              className={`${inputClass} pl-9`}
            />
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                    <th className="px-5 py-3">Date</th>
                    <th className="px-4 py-3">Product / SKU</th>
                    <th className="px-4 py-3 text-right">Change</th>
                    <th className="px-4 py-3 text-right">New Balance</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-5 py-3">Recorded By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredMovements.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {formatDate(m.date, dateFmt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{m.productName}</div>
                        <div className="font-mono text-[11px] text-slate-400">{m.sku}</div>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums ${
                          m.delta >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {m.delta >= 0 ? `+${m.delta}` : m.delta}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                        {m.newStock}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{m.reason}</td>
                      <td className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400">{m.user}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Inventory Product"
        subtitle="Create a new SKU tracked across sales orders, invoices, and procurement."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>SKU Code</label>
              <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="ZYR-SNS-510" className={`${inputClass} font-mono uppercase`} required />
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
                <option value="Controllers">Controllers</option>
                <option value="Sensors">Sensors</option>
                <option value="Enclosures">Enclosures</option>
                <option value="Power">Power</option>
                <option value="Hardware">Hardware</option>
                <option value="Packaging">Packaging</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Product Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Edge Vibration Monitor v2" className={inputClass} required />
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className={labelClass}>Cost Price</label>
              <input type="number" min={0} step="0.01" value={costPrice} onChange={(e) => setCostPrice(Number(e.target.value))} className={`${inputClass} font-mono`} required />
            </div>
            <div>
              <label className={labelClass}>Unit Price</label>
              <input type="number" min={0} step="0.01" value={unitPrice} onChange={(e) => setUnitPrice(Number(e.target.value))} className={`${inputClass} font-mono`} required />
            </div>
            <div>
              <label className={labelClass}>Opening Stock</label>
              <input type="number" min={0} value={stock} onChange={(e) => setStock(Number(e.target.value))} className={`${inputClass} font-mono`} required />
            </div>
            <div>
              <label className={labelClass}>Reorder Min</label>
              <input type="number" min={0} value={reorderLevel} onChange={(e) => setReorderLevel(Number(e.target.value))} className={`${inputClass} font-mono`} required />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Warehouse Location</label>
              <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)} className={inputClass}>
                <option value="San Francisco Hub">San Francisco Hub</option>
                <option value="Chicago Depot">Chicago Depot</option>
                <option value="Austin Facility">Austin Facility</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Preferred Supplier</label>
              <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={inputClass}>
                {state.vendors.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Description</label>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Technical summary or handling notes..." className={inputClass} />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Add SKU</button>
          </div>
        </form>
      </Modal>

      {/* Edit Product Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Edit ${editing?.sku || 'Product'}`}
        subtitle="Changes immediately recalculate status thresholds and valuations."
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>SKU Code</label>
              <input type="text" value={eSku} onChange={(e) => setESku(e.target.value)} className={`${inputClass} font-mono uppercase`} required />
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <select value={eCategory} onChange={(e) => setECategory(e.target.value)} className={inputClass}>
                <option value="Controllers">Controllers</option>
                <option value="Sensors">Sensors</option>
                <option value="Enclosures">Enclosures</option>
                <option value="Power">Power</option>
                <option value="Hardware">Hardware</option>
                <option value="Packaging">Packaging</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Product Name</label>
            <input type="text" value={eName} onChange={(e) => setEName(e.target.value)} className={inputClass} required />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelClass}>Cost Price</label>
              <input type="number" min={0} step="0.01" value={eCostPrice} onChange={(e) => setECostPrice(Number(e.target.value))} className={`${inputClass} font-mono`} required />
            </div>
            <div>
              <label className={labelClass}>Unit Price</label>
              <input type="number" min={0} step="0.01" value={eUnitPrice} onChange={(e) => setEUnitPrice(Number(e.target.value))} className={`${inputClass} font-mono`} required />
            </div>
            <div>
              <label className={labelClass}>Reorder Min</label>
              <input type="number" min={0} value={eReorder} onChange={(e) => setEReorder(Number(e.target.value))} className={`${inputClass} font-mono`} required />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Warehouse Location</label>
              <select value={eWarehouse} onChange={(e) => setEWarehouse(e.target.value)} className={inputClass}>
                <option value="San Francisco Hub">San Francisco Hub</option>
                <option value="Chicago Depot">Chicago Depot</option>
                <option value="Austin Facility">Austin Facility</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Preferred Supplier</label>
              <select value={eSupplierId} onChange={(e) => setESupplierId(e.target.value)} className={inputClass}>
                {state.vendors.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Description</label>
            <textarea rows={2} value={eDescription} onChange={(e) => setEDescription(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setEditing(null)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Product</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete product SKU?"
        message={`Remove ${deleteTarget?.name || ''} (${deleteTarget?.sku || ''}) from the inventory catalog?`}
        confirmLabel="Delete Product"
        onConfirm={() => {
          if (deleteTarget) deleteProduct(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
