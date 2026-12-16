'use client';

import React, { useEffect, useState } from 'react';
import { Modal, ModalButton, Field, inputClass } from '@/src/components/ui/Modal';
import { useStorekeeper } from '@/src/components/storekeeper/store';

export const ItemFormModal: React.FC = () => {
  const { itemFormState, closeItemFormModal, categories, uoms, warehouses, suppliers, saveItem } =
    useStorekeeper();
  const { open, editItem } = itemFormState;

  const [sku, setSku] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [uomCode, setUomCode] = useState('PCS');
  const [warehouseId, setWarehouseId] = useState('');
  const [binLocation, setBinLocation] = useState('Z1-A01');
  const [onHand, setOnHand] = useState('0');
  const [reserved, setReserved] = useState('0');
  const [minLevel, setMinLevel] = useState('5');
  const [reorderPoint, setReorderPoint] = useState('10');
  const [maxLevel, setMaxLevel] = useState('30');
  const [unitCostWac, setUnitCostWac] = useState('250');
  const [supplierId, setSupplierId] = useState('');
  const [leadTimeDays, setLeadTimeDays] = useState('5');
  const [batchTracked, setBatchTracked] = useState(false);
  const [serialTracked, setSerialTracked] = useState(false);
  const [batchNumber, setBatchNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editItem) {
      setSku(editItem.sku);
      setPartNumber(editItem.partNumber);
      setName(editItem.name);
      setDescription(editItem.description);
      setCategoryId(editItem.categoryId);
      setUomCode(editItem.uomCode);
      setWarehouseId(editItem.warehouseId);
      setBinLocation(editItem.binLocation);
      setOnHand(String(editItem.onHand));
      setReserved(String(editItem.reserved));
      setMinLevel(String(editItem.minLevel));
      setReorderPoint(String(editItem.reorderPoint));
      setMaxLevel(String(editItem.maxLevel));
      setUnitCostWac(String(editItem.unitCostWac));
      setSupplierId(editItem.supplierId);
      setLeadTimeDays(String(editItem.leadTimeDays));
      setBatchTracked(editItem.batchTracked);
      setSerialTracked(editItem.serialTracked);
      setBatchNumber(editItem.batchNumber || '');
      setExpiryDate(editItem.expiryDate || '');
    } else {
      setSku('');
      setPartNumber('');
      setName('');
      setDescription('');
      setCategoryId(categories[0]?.id ?? '');
      setUomCode(uoms[0]?.code ?? 'PCS');
      setWarehouseId(warehouses[0]?.id ?? '');
      setBinLocation('Z1-A01');
      setOnHand('0');
      setReserved('0');
      setMinLevel('5');
      setReorderPoint('10');
      setMaxLevel('40');
      setUnitCostWac('150');
      setSupplierId(suppliers[0]?.id ?? '');
      setLeadTimeDays('5');
      setBatchTracked(false);
      setSerialTracked(false);
      setBatchNumber('');
      setExpiryDate('');
    }
  }, [open, editItem, categories, uoms, warehouses, suppliers]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sku.trim() || !name.trim() || !categoryId || !warehouseId) {
      setError('SKU, Item Name, Category, and Warehouse are required.');
      return;
    }
    const onHandNum = Number(onHand);
    const reservedNum = Number(reserved);
    const minNum = Number(minLevel);
    const ropNum = Number(reorderPoint);
    const maxNum = Number(maxLevel);
    const costNum = Number(unitCostWac);

    if ([onHandNum, reservedNum, minNum, ropNum, maxNum, costNum].some((n) => Number.isNaN(n) || n < 0)) {
      setError('Numeric stock quantities and unit cost must be zero or positive.');
      return;
    }
    if (reservedNum > onHandNum) {
      setError('Reserved quantity cannot exceed total On-Hand stock.');
      return;
    }
    if (ropNum < minNum || maxNum < ropNum) {
      setError('Threshold hierarchy must satisfy: Minimum <= Reorder Point <= Maximum.');
      return;
    }

    saveItem({
      ...(editItem ? { id: editItem.id } : {}),
      sku: sku.trim().toUpperCase(),
      partNumber: partNumber.trim() || sku.trim().toUpperCase(),
      name: name.trim(),
      description: description.trim() || `${name.trim()} — enterprise maintenance spare part.`,
      categoryId,
      uomCode,
      warehouseId,
      binLocation: binLocation.trim() || 'Z1-A01',
      onHand: onHandNum,
      reserved: reservedNum,
      minLevel: minNum,
      reorderPoint: ropNum,
      maxLevel: maxNum,
      unitCostWac: costNum,
      supplierId,
      leadTimeDays: Math.max(1, Number(leadTimeDays) || 5),
      batchTracked,
      serialTracked,
      batchNumber: batchNumber.trim() || undefined,
      expiryDate: expiryDate.trim() || undefined,
    });
  };

  return (
    <Modal
      open={open}
      onClose={closeItemFormModal}
      size="lg"
      title={editItem ? `Edit Catalogue Item — ${editItem.sku}` : 'Add New Inventory Item'}
      subtitle="Define master SKU attributes, warehouse bin assignment, reorder thresholds, and WAC valuation."
      footer={
        <>
          <ModalButton type="button" variant="secondary" onClick={closeItemFormModal}>
            Cancel
          </ModalButton>
          <ModalButton type="submit" form="storekeeper-item-form" variant="primary">
            {editItem ? 'Save Changes' : 'Create Catalogue Item'}
          </ModalButton>
        </>
      }
    >
      <form id="storekeeper-item-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="SKU Code" required>
            <input
              type="text"
              required
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="e.g. HVC-FLT-901"
              className={`${inputClass} font-mono uppercase`}
            />
          </Field>
          <Field label="Manufacturer Part Number">
            <input
              type="text"
              value={partNumber}
              onChange={(e) => setPartNumber(e.target.value)}
              placeholder="e.g. TRN-M901-GH"
              className={`${inputClass} font-mono`}
            />
          </Field>
        </div>

        <Field label="Item Name" required>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Carrier Chiller Flow Switch Assembly"
            className={inputClass}
          />
        </Field>

        <Field label="Technical Description">
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Specifications, asset compatibility, and handling instructions"
            className={inputClass}
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Category" required>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputClass}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Unit of Measure" required>
            <select value={uomCode} onChange={(e) => setUomCode(e.target.value)} className={inputClass}>
              {uoms.map((u) => (
                <option key={u.id} value={u.code}>
                  {u.code} — {u.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Preferred Supplier">
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={inputClass}>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Warehouse / Store" required>
            <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className={inputClass}>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.code} — {w.branchName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Bin / Rack Location">
            <input
              type="text"
              value={binLocation}
              onChange={(e) => setBinLocation(e.target.value)}
              className={`${inputClass} font-mono uppercase`}
            />
          </Field>
          <Field label="Unit Cost WAC (GHS)" required>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={unitCostWac}
              onChange={(e) => setUnitCostWac(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Field label="On Hand">
            <input
              type="number"
              min="0"
              step="1"
              value={onHand}
              onChange={(e) => setOnHand(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </Field>
          <Field label="Reserved">
            <input
              type="number"
              min="0"
              step="1"
              value={reserved}
              onChange={(e) => setReserved(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </Field>
          <Field label="Min Level">
            <input
              type="number"
              min="0"
              step="1"
              value={minLevel}
              onChange={(e) => setMinLevel(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </Field>
          <Field label="Reorder Point">
            <input
              type="number"
              min="0"
              step="1"
              value={reorderPoint}
              onChange={(e) => setReorderPoint(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </Field>
          <Field label="Max Level">
            <input
              type="number"
              min="0"
              step="1"
              value={maxLevel}
              onChange={(e) => setMaxLevel(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-4 pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A]">
              <input
                type="checkbox"
                checked={batchTracked}
                onChange={(e) => setBatchTracked(e.target.checked)}
                className="rounded border-slate-300 text-[#FF5B00] focus:ring-[#FF5B00]"
              />
              Batch Tracked
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A]">
              <input
                type="checkbox"
                checked={serialTracked}
                onChange={(e) => setSerialTracked(e.target.checked)}
                className="rounded border-slate-300 text-[#FF5B00] focus:ring-[#FF5B00]"
              />
              Serial Tracked
            </label>
          </div>
          <Field label="Batch Number">
            <input
              type="text"
              value={batchNumber}
              onChange={(e) => setBatchNumber(e.target.value)}
              placeholder="Optional"
              className={`${inputClass} font-mono`}
            />
          </Field>
          <Field label="Expiry Date">
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
      </form>
    </Modal>
  );
};
