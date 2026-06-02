import { useEffect, useMemo, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Modal from '../components/Modal.jsx';
import { hardDeleteRow, listCustomerProducts, listCustomerRecords, listCustomers, saveCustomer, saveCustomerProduct, saveCustomerRecord } from '../services/db.js';
import { inDateRange, money, textMatch, today } from '../utils/money.js';
import SectionShell from './SectionShell.jsx';

export default function CustomersSection({ projectId, search, from, to, onChanged, mode = 'all' }) {
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [records, setRecords] = useState([]);
  const [customerModal, setCustomerModal] = useState(null);
  const [productModal, setProductModal] = useState(null);
  const [recordModal, setRecordModal] = useState(null);
  const [selectedRecordCustomerId, setSelectedRecordCustomerId] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [error, setError] = useState('');
  const showSettings = mode === 'all' || mode === 'settings';
  const showEntries = mode === 'all' || mode === 'entries';

  const load = () => Promise.all([listCustomers(projectId), listCustomerProducts(projectId), listCustomerRecords(projectId)]).then(([c, p, r]) => {
    setCustomers(c.data ?? []);
    setProducts(p.data ?? []);
    setRecords(r.data ?? []);
    setError(c.error?.message ?? p.error?.message ?? r.error?.message ?? '');
  });

  useEffect(() => {
    load();
  }, [projectId]);

  useEffect(() => {
    if (!recordModal) return;
    setSelectedRecordCustomerId(recordModal.customer_id ?? customers[0]?.id ?? '');
  }, [recordModal, customers]);

  const visible = useMemo(
    () => records.filter((row) => inDateRange(row, from, to) && textMatch(row, search, [(r) => r.customers?.name, (r) => r.service_type])),
    [records, search, from, to],
  );

  async function saveCustomerForm(event) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const { error: saveError } = await saveCustomer({ id: customerModal?.id, project_id: projectId, name: form.get('name') });
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setCustomerModal(null);
    load();
    onChanged?.();
  }

  async function saveProductForm(event) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const customerId = form.get('customer_id');
    if (!customerId) {
      setError('لازم تضيف زبون أولاً قبل إضافة منتج.');
      return;
    }
    const { error: saveError } = await saveCustomerProduct({
      id: productModal?.id,
      project_id: projectId,
      customer_id: customerId,
      product_type: form.get('product_type'),
      price_per_unit: Number(form.get('price_per_unit')),
    });
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setProductModal(null);
    load();
    onChanged?.();
  }

  async function saveRecordForm(event) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const product = products.find((item) => item.id === form.get('product_id') && item.customer_id === form.get('customer_id'));
    if (!product) {
      setError('لازم تضيف منتج للزبون أولاً.');
      return;
    }
    const quantity = Number(form.get('quantity'));
    const price = Number(product.price_per_unit || 0);
    const { error: saveError } = await saveCustomerRecord({
      id: recordModal?.id,
      project_id: projectId,
      customer_id: product.customer_id,
      date: form.get('date'),
      service_type: product.product_type,
      quantity,
      price_per_unit: price,
      total: quantity * price,
    });
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setRecordModal(null);
    load();
    onChanged?.();
  }

  async function removeRecord() {
    await hardDeleteRow('customer_records', confirm.id);
    setConfirm(null);
    load();
    onChanged?.();
  }

  async function removeSetting(table, id) {
    const { error: deleteError } = await hardDeleteRow(table, id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    load();
    onChanged?.();
  }

  const selectedProductId = products.find((item) => item.customer_id === recordModal?.customer_id && item.product_type === recordModal?.service_type)?.id ?? '';
  const recordProducts = products.filter((item) => item.customer_id === selectedRecordCustomerId);

  return (
    <div className="space-y-4">
      {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}

      {showSettings ? (
        <>
          <SectionShell title="إدارة الزبائن" action={{ label: 'إضافة زبون', onClick: () => setCustomerModal({}) }}>
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-right text-slate-500"><tr><th className="p-3">الزبون</th><th className="no-print p-3"></th></tr></thead>
              <tbody>{customers.map((customer) => <tr key={customer.id} className="border-t border-slate-100"><td className="p-3">{customer.name}</td><td className="no-print p-3 text-left"><button className="ml-3 text-slate-600" onClick={() => setCustomerModal(customer)}>تعديل</button><button className="text-red-600" onClick={() => removeSetting('customers', customer.id)}>حذف</button></td></tr>)}</tbody>
            </table>
          </SectionShell>

          <SectionShell title="منتجات الزبائن وتسعيرتها" action={{ label: 'إضافة منتج', onClick: () => setProductModal({}) }}>
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-right text-slate-500"><tr><th className="p-3">الزبون</th><th className="p-3">المنتج</th><th className="p-3 text-left">سعر الوحدة</th><th className="no-print p-3"></th></tr></thead>
              <tbody>{products.map((product) => <tr key={product.id} className="border-t border-slate-100"><td className="p-3">{product.customers?.name}</td><td className="p-3">{product.product_type}</td><td className="p-3 text-left">{money(product.price_per_unit)}</td><td className="no-print p-3 text-left"><button className="ml-3 text-slate-600" onClick={() => setProductModal(product)}>تعديل</button><button className="text-red-600" onClick={() => removeSetting('customer_products', product.id)}>حذف</button></td></tr>)}</tbody>
            </table>
          </SectionShell>
        </>
      ) : null}

      {showEntries ? (
        <SectionShell title="سجلات الزبائن" action={{ label: 'إضافة منتج للزبون', onClick: () => setRecordModal({ date: today() }) }}>
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-right text-slate-500"><tr><th className="p-3">التاريخ</th><th className="p-3">الزبون</th><th className="p-3">المنتج</th><th className="p-3">الكمية</th><th className="p-3">سعر الوحدة</th><th className="p-3 text-left">المجموع</th><th className="no-print p-3"></th></tr></thead>
            <tbody>{visible.map((row) => <tr key={row.id} className="border-t border-slate-100"><td className="p-3">{row.date}</td><td className="p-3">{row.customers?.name}</td><td className="p-3">{row.service_type}</td><td className="p-3">{row.quantity}</td><td className="p-3">{money(row.price_per_unit)}</td><td className="p-3 text-left font-medium">{money(row.total)}</td><td className="no-print p-3 text-left"><button className="ml-3 text-slate-600" onClick={() => setRecordModal(row)}>تعديل</button><button className="text-red-600" onClick={() => setConfirm(row)}>حذف</button></td></tr>)}</tbody>
          </table>
        </SectionShell>
      ) : null}

      <Modal title="زبون" open={Boolean(customerModal)} onClose={() => setCustomerModal(null)} width="max-w-md"><form className="grid gap-4" onSubmit={saveCustomerForm}><input name="name" placeholder="اسم الزبون" defaultValue={customerModal?.name} className="rounded-md border border-slate-200 px-3 py-2" required /><button className="rounded-md bg-slate-950 px-4 py-2 font-medium text-white">حفظ</button></form></Modal>
      <Modal title="منتج زبون" open={Boolean(productModal)} onClose={() => setProductModal(null)} width="max-w-md"><form className="grid gap-4" onSubmit={saveProductForm}><select name="customer_id" defaultValue={productModal?.customer_id ?? customers[0]?.id ?? ''} className="rounded-md border border-slate-200 px-3 py-2" required><option value="" disabled>اختر الزبون</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><input name="product_type" placeholder="اسم المنتج" defaultValue={productModal?.product_type} className="rounded-md border border-slate-200 px-3 py-2" required /><input name="price_per_unit" type="number" step="0.01" min="0" placeholder="سعر الوحدة" defaultValue={productModal?.price_per_unit} className="rounded-md border border-slate-200 px-3 py-2" required /><button className="rounded-md bg-slate-950 px-4 py-2 font-medium text-white">حفظ</button></form></Modal>
      <Modal title="إضافة منتج للزبون" open={Boolean(recordModal)} onClose={() => setRecordModal(null)} width="max-w-lg"><form className="grid gap-4" onSubmit={saveRecordForm}><input name="date" type="date" defaultValue={recordModal?.date} className="rounded-md border border-slate-200 px-3 py-2" required /><select name="customer_id" value={selectedRecordCustomerId} onChange={(event) => setSelectedRecordCustomerId(event.target.value)} className="rounded-md border border-slate-200 px-3 py-2" required><option value="" disabled>اختر الزبون</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><select name="product_id" defaultValue={selectedProductId} className="rounded-md border border-slate-200 px-3 py-2" required><option value="" disabled>اختر الصنف</option>{recordProducts.map((p) => <option key={p.id} value={p.id}>{p.product_type} - {money(p.price_per_unit)}</option>)}</select><input name="quantity" type="number" step="0.01" min="0" placeholder="الكمية: 0.5 أو 1.25 أو 1.5" defaultValue={recordModal?.quantity} className="rounded-md border border-slate-200 px-3 py-2" required /><button className="rounded-md bg-slate-950 px-4 py-2 font-medium text-white">حفظ</button></form></Modal>
      <ConfirmDialog open={Boolean(confirm)} title="تأكيد الحذف" message="سيتم حذف هذا السجل نهائياً من قاعدة البيانات." confirmText="حذف" onCancel={() => setConfirm(null)} onConfirm={removeRecord} />
    </div>
  );
}
