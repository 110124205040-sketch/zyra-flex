import { useEffect, useMemo, useState } from 'react';
import { Check, PackageCheck, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useErp } from '../store/ErpContext';
import type { PurchaseOrderStatus, Vendor } from '../types/erp';
import { addDaysISO, formatCurrency, formatDate, todayISO } from '../utils/format';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  EmptyState,
  inputClass,
  labelClass,
  Modal,
  SegmentedTabs,
  StatusLabel,
} from '../components/ui/Primitives';

export function ProcurementPage() {
  const {
    state,
    addPurchaseOrder,
    updatePurchaseOrderStatus,
    deletePurchaseOrder,
    addVendor,
    updateVendor,
    deleteVendor,
    quickCreateTarget,
    setQuickCreateTarget,
  } = useErp();

  const [tab, setTab] = useState<'orders' | 'vendors'>('orders');
  const [search, setSearch] = useState('');
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'po' | 'vendor'; id: string; label: string } | null>(null);

  // PO form
  const [vendorId, setVendorId] = useState(state.vendors[0]?.id || '');
  const [productId, setProductId] = useState(state.products[0]?.id || '');
  const [quantity, setQuantity] = useState(20);
  const [expectedDate, setExpectedDate] = useState(addDaysISO(10));
  const [poNotes, setPoNotes] = useState('');

  // Vendor form
  const [vName, setVName] = useState('');
  const [vContact, setVContact] = useState('');
  const [vEmail, setVEmail] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vCategory, setVCategory] = useState('Hardware Components');
  const [vLocation, setVLocation] = useState('');
  const [vTerms, setVTerms] = useState('Net 30');
  const [vLead, setVLead] = useState(7);

  // Edit Vendor form
  const [evName, setEvName] = useState('');
  const [evContact, setEvContact] = useState('');
  const [evEmail, setEvEmail] = useState('');
  const [evPhone, setEvPhone] = useState('');
  const [evCategory, setEvCategory] = useState('Hardware Components');
  const [evLocation, setEvLocation] = useState('');
  const [evTerms, setEvTerms] = useState('Net 30');
  const [evLead, setEvLead] = useState(7);
  const [evStatus, setEvStatus] = useState<Vendor['status']>('Active');

  useEffect(() => {
    if (quickCreateTarget === 'po') {
      setTab('orders');
      setPoModalOpen(true);
      setQuickCreateTarget(null);
    }
  }, [quickCreateTarget, setQuickCreateTarget]);

  const currency = state.settings.currency;
  const dateFmt = state.settings.dateFormat;

  const filteredPOs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return state.purchaseOrders;
    return state.purchaseOrders.filter(
      (po) =>
        po.id.toLowerCase().includes(q) ||
        po.vendorName.toLowerCase().includes(q) ||
        po.items.some((i) => i.productName.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q)),
    );
  }, [state.purchaseOrders, search]);

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return state.vendors;
    return state.vendors.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.location.toLowerCase().includes(q),
    );
  }, [state.vendors, search]);

  const selectedProduct = state.products.find((p) => p.id === productId);

  const openEditVendor = (v: Vendor) => {
    setEditingVendor(v);
    setEvName(v.name);
    setEvContact(v.contactName);
    setEvEmail(v.email);
    setEvPhone(v.phone);
    setEvCategory(v.category);
    setEvLocation(v.location);
    setEvTerms(v.paymentTerms);
    setEvLead(v.leadTimeDays);
    setEvStatus(v.status);
  };

  const handleCreatePO = (e: React.FormEvent) => {
    e.preventDefault();
    const vendor = state.vendors.find((v) => v.id === vendorId);
    if (!vendor || !selectedProduct) return;
    addPurchaseOrder({
      vendorId: vendor.id,
      vendorName: vendor.name,
      date: todayISO(),
      expectedDate,
      status: 'Ordered',
      items: [
        {
          productId: selectedProduct.id,
          productName: selectedProduct.name,
          sku: selectedProduct.sku,
          quantity: Number(quantity),
          unitCost: selectedProduct.costPrice,
        },
      ],
      total: Number(quantity) * selectedProduct.costPrice,
      notes: poNotes.trim() || undefined,
    });
    setPoModalOpen(false);
    setPoNotes('');
  };

  const handleCreateVendor = (e: React.FormEvent) => {
    e.preventDefault();
    addVendor({
      name: vName.trim(),
      contactName: vContact.trim(),
      email: vEmail.trim(),
      phone: vPhone.trim() || '+1 (555) 010-0000',
      category: vCategory,
      leadTimeDays: Number(vLead),
      paymentTerms: vTerms,
      rating: 4.5,
      totalSpend: 0,
      location: vLocation.trim() || 'United States',
      status: 'Active',
    });
    setVendorModalOpen(false);
    setVName('');
    setVContact('');
    setVEmail('');
    setVPhone('');
    setVLocation('');
  };

  const handleSaveVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVendor) return;
    updateVendor(editingVendor.id, {
      name: evName.trim(),
      contactName: evContact.trim(),
      email: evEmail.trim(),
      phone: evPhone.trim(),
      category: evCategory,
      location: evLocation.trim(),
      paymentTerms: evTerms,
      leadTimeDays: Number(evLead),
      status: evStatus,
    });
    setEditingVendor(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Procurement & Vendors
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage supplier contracts, edit vendor details, and issue purchase orders. Receiving a PO updates stock automatically.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={() => setVendorModalOpen(true)} className={btnSecondaryClass}>
            <Plus className="h-3.5 w-3.5" />
            Add Vendor
          </button>
          <button type="button" onClick={() => setPoModalOpen(true)} className={btnPrimaryClass}>
            <Plus className="h-3.5 w-3.5" />
            New Purchase Order
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'orders', label: 'Purchase Orders', count: state.purchaseOrders.length },
            { value: 'vendors', label: 'Vendors Directory', count: state.vendors.length },
          ]}
        />
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === 'orders' ? 'Search PO #, vendor, SKU...' : 'Search vendor or category...'}
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      {tab === 'orders' ? (
        filteredPOs.length === 0 ? (
          <EmptyState
            title="No purchase orders found"
            description="Issue a purchase order to replenish stock from your preferred vendors."
            actionLabel="New Purchase Order"
            onAction={() => setPoModalOpen(true)}
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                    <th className="px-5 py-3">PO Number</th>
                    <th className="px-4 py-3">Vendor</th>
                    <th className="px-4 py-3">Line Items</th>
                    <th className="px-4 py-3">Expected</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredPOs.map((po) => (
                    <tr key={po.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5 font-mono text-xs font-medium text-accent">{po.id}</td>
                      <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-slate-100">{po.vendorName}</td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {po.items.map((it) => `${it.quantity}× ${it.sku}`).join(', ')}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {formatDate(po.expectedDate, dateFmt)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusLabel status={po.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatCurrency(po.total, currency)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          {po.status === 'Draft' ? (
                            <button
                              type="button"
                              onClick={() => updatePurchaseOrderStatus(po.id, 'Approved' as PurchaseOrderStatus)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-accent hover:bg-accent-soft cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Approve
                            </button>
                          ) : null}
                          {po.status !== 'Received' ? (
                            <button
                              type="button"
                              onClick={() => updatePurchaseOrderStatus(po.id, 'Received')}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 cursor-pointer dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                            >
                              <PackageCheck className="h-3.5 w-3.5" />
                              Receive
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ kind: 'po', id: po.id, label: po.id })}
                            aria-label={`Delete ${po.id}`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredVendors.map((v) => (
            <div
              key={v.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      {v.name}
                    </h3>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {v.category} · {v.location}
                    </div>
                  </div>
                  <StatusLabel status={v.status} />
                </div>
                <div className="mt-4 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                  <div>Contact: {v.contactName}</div>
                  <div>{v.email}</div>
                  <div className="font-mono">{v.phone}</div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <div className="text-slate-500 dark:text-slate-400">
                  {v.paymentTerms} · {v.leadTimeDays}d lead · {v.rating.toFixed(1)}/5
                </div>
                <div className="flex items-center gap-2">
                  <span className="mr-1 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(v.totalSpend, currency, true)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditVendor(v)}
                    aria-label={`Edit vendor ${v.name}`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-accent cursor-pointer dark:hover:bg-slate-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ kind: 'vendor', id: v.id, label: v.name })}
                    aria-label={`Remove vendor ${v.name}`}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create PO Modal */}
      <Modal
        open={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title="New Purchase Order"
        subtitle="Order replenishment stock from a registered vendor."
      >
        <form onSubmit={handleCreatePO} className="space-y-4">
          <div>
            <label className={labelClass}>Supplier</label>
            <select value={vendorId} onChange={(e) => setVendorId(e.target.value)} className={inputClass} required>
              {state.vendors.map((v) => (
                <option key={v.id} value={v.id}>{v.name} ({v.paymentTerms})</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Product SKU</label>
            <select value={productId} onChange={(e) => setProductId(e.target.value)} className={inputClass} required>
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>{p.sku} — {p.name} (Cost: {formatCurrency(p.costPrice, currency)})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Quantity</label>
              <input type="number" min={1} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className={`${inputClass} font-mono`} required />
            </div>
            <div>
              <label className={labelClass}>Expected Arrival</label>
              <input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} className={inputClass} required />
            </div>
          </div>
          <div>
            <label className={labelClass}>Notes (Optional)</label>
            <input type="text" value={poNotes} onChange={(e) => setPoNotes(e.target.value)} placeholder="Dock instructions or freight terms" className={inputClass} />
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">
            <span>Estimated Total</span>
            <span className="font-mono tabular-nums">{formatCurrency((selectedProduct?.costPrice || 0) * quantity, currency)}</span>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setPoModalOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Create PO</button>
          </div>
        </form>
      </Modal>

      {/* Add Vendor Modal */}
      <Modal
        open={vendorModalOpen}
        onClose={() => setVendorModalOpen(false)}
        title="Register Supplier"
        subtitle="Add a vendor to the procurement directory."
      >
        <form onSubmit={handleCreateVendor} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Vendor Name</label>
              <input type="text" value={vName} onChange={(e) => setVName(e.target.value)} placeholder="Apex Precision Supply" className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <select value={vCategory} onChange={(e) => setVCategory(e.target.value)} className={inputClass}>
                <option value="Hardware Components">Hardware Components</option>
                <option value="Electronics">Electronics</option>
                <option value="Raw Materials">Raw Materials</option>
                <option value="Packaging">Packaging</option>
                <option value="Logistics">Logistics</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Contact Person</label>
              <input type="text" value={vContact} onChange={(e) => setVContact(e.target.value)} placeholder="Jordan Lee" className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Email</label>
              <input type="email" value={vEmail} onChange={(e) => setVEmail(e.target.value)} placeholder="orders@vendor.com" className={inputClass} required />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelClass}>Location</label>
              <input type="text" value={vLocation} onChange={(e) => setVLocation(e.target.value)} placeholder="Denver, CO" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Payment Terms</label>
              <select value={vTerms} onChange={(e) => setVTerms(e.target.value)} className={inputClass}>
                <option value="Net 15">Net 15</option>
                <option value="Net 30">Net 30</option>
                <option value="Net 45">Net 45</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Lead Time (days)</label>
              <input type="number" min={1} value={vLead} onChange={(e) => setVLead(Number(e.target.value))} className={`${inputClass} font-mono`} />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setVendorModalOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Vendor</button>
          </div>
        </form>
      </Modal>

      {/* Edit Vendor Modal */}
      <Modal
        open={Boolean(editingVendor)}
        onClose={() => setEditingVendor(null)}
        title={`Edit ${editingVendor?.name || 'Supplier'}`}
        subtitle="Update contact info, lead times, payment terms, or vendor status."
      >
        <form onSubmit={handleSaveVendor} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Vendor Name</label>
              <input type="text" value={evName} onChange={(e) => setEvName(e.target.value)} className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <select value={evCategory} onChange={(e) => setEvCategory(e.target.value)} className={inputClass}>
                <option value="Hardware Components">Hardware Components</option>
                <option value="Electronics">Electronics</option>
                <option value="Raw Materials">Raw Materials</option>
                <option value="Packaging">Packaging</option>
                <option value="Logistics">Logistics</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Contact Person</label>
              <input type="text" value={evContact} onChange={(e) => setEvContact(e.target.value)} className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Email</label>
              <input type="email" value={evEmail} onChange={(e) => setEvEmail(e.target.value)} className={inputClass} required />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Phone</label>
              <input type="text" value={evPhone} onChange={(e) => setEvPhone(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Location</label>
              <input type="text" value={evLocation} onChange={(e) => setEvLocation(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelClass}>Payment Terms</label>
              <select value={evTerms} onChange={(e) => setEvTerms(e.target.value)} className={inputClass}>
                <option value="Net 15">Net 15</option>
                <option value="Net 30">Net 30</option>
                <option value="Net 45">Net 45</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Lead Time (days)</label>
              <input type="number" min={1} value={evLead} onChange={(e) => setEvLead(Number(e.target.value))} className={`${inputClass} font-mono`} />
            </div>
            <div>
              <label className={labelClass}>Status</label>
              <select value={evStatus} onChange={(e) => setEvStatus(e.target.value as Vendor['status'])} className={inputClass}>
                <option value="Preferred">Preferred</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setEditingVendor(null)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Vendor</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={deleteTarget?.kind === 'vendor' ? 'Remove supplier?' : 'Delete purchase order?'}
        message={`This will remove ${deleteTarget?.label || ''} from your procurement records.`}
        confirmLabel="Confirm Delete"
        onConfirm={() => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'vendor') {
            deleteVendor(deleteTarget.id);
          } else {
            deletePurchaseOrder(deleteTarget.id);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
