// import { useMemo, useState } from 'react'
// import { Calendar, Clock, Download, Printer } from 'lucide-react'
// import PdfActionsModal from '../components/PdfActionsModal'
// import TableState from '../components/TableState'
// import useAsyncData from '../hooks/useAsyncData'
// import useToast from '../hooks/useToast'
// import useNow from '../hooks/useNow'
// import { getProducts } from '../services/productsService'
// import { getUnits } from '../services/unitsService'
// import { getStock } from '../services/stockService'
// import { createBilling } from '../services/vouchersService'
// import { getErrorMessage } from '../services/api'
// import { formatDate, formatQty, formatQtyWithUnit, formatTime, formatVoucher } from '../utils/format'
// import { buildVoucherPdf, getPaperSize } from '../utils/voucherPdf'
// import { downloadCsv, todayStamp } from '../utils/pdfActions'

// const load = () => Promise.all([getProducts(), getUnits(), getStock()])

// const QTY_RE = /^\d+(\.\d{1,3})?$/ // up to 3 decimals, any unit

// // One stock line = one product in one unit. Units are never converted.
// const rowKey = (productId, unitId) => `${productId}:${unitId}`

// /*
//  * BILLING page.
//  *  - The list is the stock balance (same numbers as the Stock page).
//  *  - "Bill Quantity" is editable (default = everything available).
//  *    Any unit allows up to 3 decimals.
//  *  - Tick the entries to bill, then "Submit Billing" creates the voucher.
//  *  - Print makes the voucher PDF (A4 / A5).
//  * Stock is added on the separate Entry page.
//  */
// export default function Billing() {
//   const toast = useToast()
//   const now = useNow()

//   const { data, loading, error, reload } = useAsyncData(load)
//   const [products, units, stock] = data ?? [[], [], []]
//   const unitName = useMemo(() => Object.fromEntries(units.map((u) => [u.id, u.unit_name])), [units])
//   const productById = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products])

//   // Stock balance rows: one per product + unit that still has stock.
//   const rows = useMemo(
//     () =>
//       stock
//         .filter((s) => Number(s.remaining_stock) > 0 && productById[s.product_id]?.is_active !== false)
//         .map((s) => {
//           const unitId = s.unit_id ?? productById[s.product_id]?.unit_id
//           const unit = unitName[unitId] ?? ''
//           return {
//             key: rowKey(s.product_id, unitId),
//             productId: s.product_id,
//             unitId,
//             name: s.product_name ?? productById[s.product_id]?.product_name ?? `#${s.product_id}`,
//             unit,
//             available: Number(s.remaining_stock),
//           }
//         }),
//     [stock, productById, unitName],
//   )

//   // Per-row edits: { [rowKey]: { quantity?, selected? } }
//   const [edits, setEdits] = useState({})
//   const patchEdit = (key, patch) =>
//     setEdits((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }))

//   const entries = rows.map((r) => {
//     const e = edits[r.key] ?? {}
//     return { ...r, quantity: e.quantity ?? String(r.available), selected: Boolean(e.selected) }
//   })

//   const [submitting, setSubmitting] = useState(false)
//   const [lastVoucher, setLastVoucher] = useState('')
//   const [lastBill, setLastBill] = useState(null) // last submitted voucher, used by Print
//   const [billError, setBillError] = useState('')
//   const [paper] = useState(getPaperSize) // paper size is no longer chosen on this page
//   const [printBill, setPrintBill] = useState(null) // bill waiting in the print popup


//   const qtyValid = (e) => {
//     const q = String(e.quantity).trim()
//     return QTY_RE.test(q) && Number(q) > 0
//   }
//   const qtyWithinStock = (e) => Number(e.quantity) <= e.available
//   const selected = entries.filter((e) => e.selected)
//   const totalQuantity = selected.reduce((sum, e) => sum + (qtyValid(e) ? Number(e.quantity) : 0), 0)
//   const allSelected = entries.length > 0 && selected.length === entries.length

//   // Untick = quantity goes back to the full available amount.
//   const toggleRow = (key, checked) =>
//     patchEdit(key, checked ? { selected: true } : { selected: false, quantity: undefined })

//   const toggleAll = (checked) =>
//     setEdits((prev) => {
//       const next = { ...prev }
//       rows.forEach((r) => {
//         next[r.key] = checked
//           ? { ...next[r.key], selected: true }
//           : { ...next[r.key], selected: false, quantity: undefined }
//       })
//       return next
//     })

//   const validateSelected = () => {
//     if (selected.length === 0) {
//       toast.error('Select at least one entry.')
//       return false
//     }
//     const invalid = selected.find((e) => !qtyValid(e))
//     if (invalid) {
//       toast.error(`${invalid.name}: enter a quantity greater than 0 (up to 3 decimals).`)
//       return false
//     }
//     const over = selected.find((e) => !qtyWithinStock(e))
//     if (over) {
//       toast.error(`${over.name}: you can bill at most ${formatQtyWithUnit(over.available, over.unit)}.`)
//       return false
//     }
//     return true
//   }

//   const handleSubmitBilling = async () => {
//     if (submitting || !validateSelected()) return
//     const billedKeys = selected.map((e) => e.key)
//     const billedItems = selected.map((e) => ({
//       name: e.name,
//       quantity: Number(e.quantity),
//       unit: e.unit,
//     }))

//     setSubmitting(true)
//     setBillError('')
//     try {
//       const voucher = await createBilling(
//         selected.map((e) => ({
//           product_id: e.productId,
//           unit_id: e.unitId,
//           quantity: Number(e.quantity),
//         })),
//       )
//       const label = formatVoucher(voucher.voucher_number)
//       setLastVoucher(label)
//       setLastBill({
//         voucherNumber: voucher.voucher_number,
//         date: voucher.voucher_date ?? new Date(),
//         items: billedItems,
//       })
//       // Reset the billed rows; whatever is left in stock shows again, unticked.
//       setEdits((prev) => {
//         const next = { ...prev }
//         billedKeys.forEach((key) => delete next[key])
//         return next
//       })
//       toast.success(`Billing submitted. Voucher ${label} created.`)
//       reload()
//     } catch (err) {
//       const message = getErrorMessage(err)
//       setBillError(message)
//       toast.error(message)
//     } finally {
//       setSubmitting(false)
//     }
//   }

//   const toPrintItems = (list) =>
//     list.map((e) => ({ name: e.name, quantity: Number(e.quantity), unit: e.unit }))

//   // Which bill to print: ticked entries -> last submitted voucher -> every entry in the list.
//   // Entries printed before billing are a draft: they have no voucher ID yet.
//   const resolveBill = () => {
//     if (selected.length > 0) {
//       if (!validateSelected()) return null
//       return { voucherNumber: null, date: new Date(), items: toPrintItems(selected) }
//     }
//     if (lastBill) return lastBill
//     if (entries.length > 0) {
//       if (entries.some((e) => !qtyValid(e) || !qtyWithinStock(e))) {
//         toast.error('Check the bill quantities before printing.')
//         return null
//       }
//       return { voucherNumber: null, date: new Date(), items: toPrintItems(entries) }
//     }
//     return null
//   }

//   // The printer icon opens a small menu: Print / Download / Share.
//   const openPrintMenu = () => {
//     const bill = resolveBill()
//     if (bill) setPrintBill(bill)
//   }

//   // Export the Available Stock list (with the bill quantities and ticks) as CSV.
//   const exportCsv = () => {
//     if (entries.length === 0) {
//       toast.error('There is nothing to export.')
//       return
//     }

//     downloadCsv(`mothys-billing-${todayStamp()}.csv`, [
//       ['S.No', 'Product', 'Unit', 'Available Quantity', 'Bill Quantity', 'Selected'],
//       ...entries.map((en, i) => [
//         i + 1,
//         en.name,
//         en.unit,
//         en.available,
//         en.quantity,
//         en.selected ? 'Yes' : 'No',
//       ]),
//     ])
//   }

//   // Called once when the print popup opens (Print / Download / Share live in PdfActionsModal).
//   const buildPdf = () => buildVoucherPdf({ ...printBill, paper })

//   return (
//     <>
//       <style>{`
//         .qty-input.qty-locked {
//           opacity: .55;
//           background: #f1f5f9;
//         }

//         .qty-input.qty-locked input {
//           cursor: not-allowed;
//         }

//       `}</style>

//       <div className="page-head">
//         <h1>Billing</h1>
//         <div className="page-head-tools">
//           <span className="chip">
//             <Calendar size={16} />
//             {formatDate(now)}
//           </span>
//           <span className="chip">
//             <Clock size={16} />
//             {formatTime(now)}
//           </span>
//         </div>
//       </div>

//       <div className="stack">
//         <div className="table-card">
//           <div className="report-head">
//             <span>Available Stock</span>
//           </div>
//           <div className="table-scroll">
//             <table className="data">
//               <thead>
//                 <tr>
//                   <th style={{ width: 90 }}>S.No</th>
//                   <th>Product</th>
//                   <th>Available</th>
//                   <th>Bill Quantity</th>
//                   <th className="chk">
//                     <input
//                       type="checkbox"
//                       checked={allSelected}
//                       onChange={(e) => toggleAll(e.target.checked)}
//                       aria-label="Select all entries"
//                       disabled={entries.length === 0}
//                     />
//                   </th>
//                 </tr>
//               </thead>
//               <tbody>
//                 {entries.map((en, i) => {
//                   const bad = !qtyValid(en) || !qtyWithinStock(en)
//                   return (
//                     <tr key={en.key} className={en.selected ? 'row-selected' : ''}>
//                       <td>{i + 1}</td>
//                       <td>{en.name}</td>
//                       <td>{formatQtyWithUnit(en.available, en.unit)}</td>
//                       <td>
//                         <label
//                           className={`qty-input ${en.selected ? '' : 'qty-locked'}`}
//                           style={en.selected && bad ? { borderColor: 'var(--red)' } : undefined}
//                           title={en.selected ? undefined : 'Tick the entry to edit the quantity'}
//                         >
//                           <input
//                             inputMode="decimal"
//                             value={en.quantity}
//                             onChange={(e) => patchEdit(en.key, { quantity: e.target.value })}
//                             aria-label="Bill quantity"
//                             disabled={!en.selected}
//                           />
//                           <span>{en.unit}</span>
//                         </label>
//                       </td>
//                       <td className="chk">
//                         <input
//                           type="checkbox"
//                           checked={en.selected}
//                           onChange={(e) => toggleRow(en.key, e.target.checked)}
//                           aria-label="Select entry"
//                         />
//                       </td>
//                     </tr>
//                   )
//                 })}
//               </tbody>
//             </table>
//           </div>
//           <TableState
//             loading={loading && entries.length === 0}
//             error={error}
//             empty={!loading && !error && entries.length === 0}
//             emptyText="No stock available. Add stock on the Entry page first."
//             onRetry={reload}
//           />
//         </div>

//         {billError && <div className="form-error">{billError}</div>}

//         <div className="bill-bar">
//           <span className="pill pill-amber">Selected Entries: {selected.length}</span>
//           <span className="pill pill-green">Total Quantity: {formatQty(totalQuantity)}</span>

//           <button
//             type="button"
//             className="btn btn-outline"
//             onClick={exportCsv}
//             disabled={entries.length === 0}
//             title="Download the stock list as CSV"
//           >
//             <Download size={16} />
//             Export CSV
//           </button>

//           <button
//             type="button"
//             className="btn btn-outline"
//             onClick={openPrintMenu}
//             disabled={selected.length === 0 && !lastBill && entries.length === 0}
//             aria-label="Print"
//             title={
//               selected.length > 0
//                 ? 'Print / share the selected entries'
//                 : lastBill
//                   ? `Print / share voucher ${lastVoucher}`
//                   : 'Print / share all entries in the list'
//             }
//           >
//             <Printer size={18} />
//           </button>

//           <div className="bill-note">
//             Voucher ID is generated on Submit Billing
//             {lastVoucher && <strong>Last: {lastVoucher}</strong>}
//           </div>
//           <button
//             type="button"
//             className="btn btn-success"
//             disabled={submitting || selected.length === 0}
//             onClick={handleSubmitBilling}
//           >
//             {submitting && <span className="spinner" />}
//             Submit Billing
//           </button>
//         </div>
//       </div>

//       {printBill && (
//         <PdfActionsModal title="Print voucher" build={buildPdf} onClose={() => setPrintBill(null)} />
//       )}
//     </>
//   )
// }
        




// import { useMemo, useState } from 'react'
// import { Calendar, Clock, Download, Printer } from 'lucide-react'
// import PdfActionsModal from '../components/PdfActionsModal'
// import TableState from '../components/TableState'
// import useAsyncData from '../hooks/useAsyncData'
// import useToast from '../hooks/useToast'
// import useNow from '../hooks/useNow'
// import { getProducts } from '../services/productsService'
// import { getUnits } from '../services/unitsService'
// import { getStock } from '../services/stockService'
// import { createBilling } from '../services/vouchersService'
// import { getErrorMessage } from '../services/api'
// import { formatDate, formatQty, formatQtyWithUnit, formatTime, formatVoucher } from '../utils/format'
// import { buildVoucherPdf, getPaperSize } from '../utils/voucherPdf'
// import { downloadCsv, todayStamp } from '../utils/pdfActions'

// const load = () => Promise.all([getProducts(), getUnits(), getStock()])

// const QTY_RE = /^\d+(\.\d{1,3})?$/ // up to 3 decimals, any unit

// // One stock line = one product in one unit. Units are never converted.
// const rowKey = (productId, unitId) => `${productId}:${unitId}`

// /*
//  * BILLING page.
//  *  - The list is the stock balance (same numbers as the Stock page).
//  *  - Same product = one table row. Its units are shown in "Available" separated by " / ",
//  *    and every unit has its own Bill Quantity box (side by side).
//  *  - "Bill Quantity" is editable (default = everything available) once its entry is ticked.
//  *    Any unit allows up to 3 decimals.
//  *  - Each unit has its own tick box, so one unit can be billed on its own.
//  *    The checkbox column ticks / unticks all units of that product at once.
//  *  - Tick the entries to bill, then "Submit Billing" creates the voucher.
//  *  - Print makes the voucher PDF (A4 / A5).
//  * Stock is added on the separate Entry page.
//  */
// export default function Billing() {
//   const toast = useToast()
//   const now = useNow()

//   const { data, loading, error, reload } = useAsyncData(load)
//   const [products, units, stock] = data ?? [[], [], []]
//   const unitName = useMemo(() => Object.fromEntries(units.map((u) => [u.id, u.unit_name])), [units])
//   const productById = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products])

//   // Stock balance rows: one per product + unit that still has stock.
//   const rows = useMemo(
//     () =>
//       stock
//         .filter((s) => Number(s.remaining_stock) > 0 && productById[s.product_id]?.is_active !== false)
//         .map((s) => {
//           const unitId = s.unit_id ?? productById[s.product_id]?.unit_id
//           const unit = unitName[unitId] ?? ''
//           return {
//             key: rowKey(s.product_id, unitId),
//             productId: s.product_id,
//             unitId,
//             name: s.product_name ?? productById[s.product_id]?.product_name ?? `#${s.product_id}`,
//             unit,
//             available: Number(s.remaining_stock),
//           }
//         }),
//     [stock, productById, unitName],
//   )

//   // Per-row edits: { [rowKey]: { quantity?, selected? } }
//   const [edits, setEdits] = useState({})
//   const patchEdit = (key, patch) =>
//     setEdits((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }))

//   const entries = rows.map((r) => {
//     const e = edits[r.key] ?? {}
//     return { ...r, quantity: e.quantity ?? String(r.available), selected: Boolean(e.selected) }
//   })

//   // Same product (in different units) is shown as ONE table row.
//   const groups = []
//   const groupIndex = {}
//   entries.forEach((en) => {
//     if (!(en.productId in groupIndex)) {
//       groupIndex[en.productId] = groups.length
//       groups.push({ productId: en.productId, name: en.name, lines: [] })
//     }
//     groups[groupIndex[en.productId]].lines.push(en)
//   })

//   const [submitting, setSubmitting] = useState(false)
//   const [lastVoucher, setLastVoucher] = useState('')
//   const [lastBill, setLastBill] = useState(null) // last submitted voucher, used by Print
//   const [billError, setBillError] = useState('')
//   const [paper] = useState(getPaperSize) // paper size is no longer chosen on this page
//   const [printBill, setPrintBill] = useState(null) // bill waiting in the print popup


//   const qtyValid = (e) => {
//     const q = String(e.quantity).trim()
//     return QTY_RE.test(q) && Number(q) > 0
//   }
//   const qtyWithinStock = (e) => Number(e.quantity) <= e.available
//   const selected = entries.filter((e) => e.selected)
//   const totalQuantity = selected.reduce((sum, e) => sum + (qtyValid(e) ? Number(e.quantity) : 0), 0)
//   const allSelected = entries.length > 0 && selected.length === entries.length

//   // Untick = quantity goes back to the full available amount.
//   const toggleRow = (key, checked) =>
//     patchEdit(key, checked ? { selected: true } : { selected: false, quantity: undefined })

//   // Checkbox column: tick / untick every unit of one product.
//   const toggleGroup = (group, checked) =>
//     setEdits((prev) => {
//       const next = { ...prev }
//       group.lines.forEach((l) => {
//         next[l.key] = checked
//           ? { ...next[l.key], selected: true }
//           : { ...next[l.key], selected: false, quantity: undefined }
//       })
//       return next
//     })

//   const toggleAll = (checked) =>
//     setEdits((prev) => {
//       const next = { ...prev }
//       rows.forEach((r) => {
//         next[r.key] = checked
//           ? { ...next[r.key], selected: true }
//           : { ...next[r.key], selected: false, quantity: undefined }
//       })
//       return next
//     })

//   const validateSelected = () => {
//     if (selected.length === 0) {
//       toast.error('Select at least one entry.')
//       return false
//     }
//     const invalid = selected.find((e) => !qtyValid(e))
//     if (invalid) {
//       toast.error(`${invalid.name}: enter a quantity greater than 0 (up to 3 decimals).`)
//       return false
//     }
//     const over = selected.find((e) => !qtyWithinStock(e))
//     if (over) {
//       toast.error(`${over.name}: you can bill at most ${formatQtyWithUnit(over.available, over.unit)}.`)
//       return false
//     }
//     return true
//   }

//   const handleSubmitBilling = async () => {
//     if (submitting || !validateSelected()) return
//     const billedKeys = selected.map((e) => e.key)
//     const billedItems = selected.map((e) => ({
//       name: e.name,
//       quantity: Number(e.quantity),
//       unit: e.unit,
//     }))

//     setSubmitting(true)
//     setBillError('')
//     try {
//       const voucher = await createBilling(
//         selected.map((e) => ({
//           product_id: e.productId,
//           unit_id: e.unitId,
//           quantity: Number(e.quantity),
//         })),
//       )
//       const label = formatVoucher(voucher.voucher_number)
//       setLastVoucher(label)
//       setLastBill({
//         voucherNumber: voucher.voucher_number,
//         date: voucher.voucher_date ?? new Date(),
//         items: billedItems,
//       })
//       // Reset the billed rows; whatever is left in stock shows again, unticked.
//       setEdits((prev) => {
//         const next = { ...prev }
//         billedKeys.forEach((key) => delete next[key])
//         return next
//       })
//       toast.success(`Billing submitted. Voucher ${label} created.`)
//       reload()
//     } catch (err) {
//       const message = getErrorMessage(err)
//       setBillError(message)
//       toast.error(message)
//     } finally {
//       setSubmitting(false)
//     }
//   }

//   const toPrintItems = (list) =>
//     list.map((e) => ({ name: e.name, quantity: Number(e.quantity), unit: e.unit }))

//   // Which bill to print: ticked entries -> last submitted voucher -> every entry in the list.
//   // Entries printed before billing are a draft: they have no voucher ID yet.
//   const resolveBill = () => {
//     if (selected.length > 0) {
//       if (!validateSelected()) return null
//       return { voucherNumber: null, date: new Date(), items: toPrintItems(selected) }
//     }
//     if (lastBill) return lastBill
//     if (entries.length > 0) {
//       if (entries.some((e) => !qtyValid(e) || !qtyWithinStock(e))) {
//         toast.error('Check the bill quantities before printing.')
//         return null
//       }
//       return { voucherNumber: null, date: new Date(), items: toPrintItems(entries) }
//     }
//     return null
//   }

//   // The printer icon opens a small menu: Print / Download / Share.
//   const openPrintMenu = () => {
//     const bill = resolveBill()
//     if (bill) setPrintBill(bill)
//   }

//   // Export the Available Stock list (with the bill quantities and ticks) as CSV.
//   const exportCsv = () => {
//     if (entries.length === 0) {
//       toast.error('There is nothing to export.')
//       return
//     }

//     downloadCsv(`mothys-billing-${todayStamp()}.csv`, [
//       ['S.No', 'Product', 'Unit', 'Available Quantity', 'Bill Quantity', 'Selected'],
//       ...entries.map((en, i) => [
//         i + 1,
//         en.name,
//         en.unit,
//         en.available,
//         en.quantity,
//         en.selected ? 'Yes' : 'No',
//       ]),
//     ])
//   }

//   // Called once when the print popup opens (Print / Download / Share live in PdfActionsModal).
//   const buildPdf = () => buildVoucherPdf({ ...printBill, paper })

//   return (
//     <>
//       <style>{`
//         .qty-input.qty-locked {
//           opacity: .55;
//           background: #f1f5f9;
//         }

//         .qty-input.qty-locked input {
//           cursor: not-allowed;
//         }

//         .qty-stack {
//           display: flex;
//           flex-direction: row;
//           flex-wrap: nowrap;
//           align-items: center;
//           gap: 10px;
//           padding: 2px 0;
//         }

//         .qty-item {
//           display: flex;
//           align-items: center;
//           gap: 4px;
//           flex: 0 0 auto;
//         }

//         .qty-stack .qty-input {
//           flex: 0 0 auto;
//           width: 104px;
//           min-width: 0;
//           height: 34px;
//           padding: 0 8px;
//           font-size: 13px;
//         }

//         .qty-stack .qty-input input {
//           width: 100%;
//           min-width: 0;
//           font-size: 13px;
//         }

//         .qty-stack .qty-input span {
//           font-size: 12px;
//           white-space: nowrap;
//         }

//       `}</style>

//       <div className="page-head">
//         <h1>Billing</h1>
//         <div className="page-head-tools">
//           <span className="chip">
//             <Calendar size={16} />
//             {formatDate(now)}
//           </span>
//           <span className="chip">
//             <Clock size={16} />
//             {formatTime(now)}
//           </span>
//         </div>
//       </div>

//       <div className="stack">
//         <div className="table-card">
//           <div className="report-head">
//             <span>Available Stock</span>
//           </div>
//           <div className="table-scroll">
//             <table className="data">
//               <thead>
//                 <tr>
//                   <th style={{ width: 60 }}>S.No</th>
//                   <th style={{ width: 140 }}>Product</th>
//                   <th>Available</th>
//                   <th className="chk" style={{ width: 48 }}>
//                     <input
//                       type="checkbox"
//                       checked={allSelected}
//                       onChange={(e) => toggleAll(e.target.checked)}
//                       aria-label="Select all entries"
//                       disabled={entries.length === 0}
//                     />
//                   </th>
//                   <th style={{ whiteSpace: 'nowrap' }}>Bill Quantity</th>
//                 </tr>
//               </thead>
//               <tbody>
//                 {groups.map((group, i) => {
//                   const groupSelected = group.lines.every((l) => l.selected)
//                   const groupAny = group.lines.some((l) => l.selected)
//                   return (
//                     <tr key={group.productId} className={groupAny ? 'row-selected' : ''}>
//                       <td>{i + 1}</td>
//                       <td style={{ overflowWrap: 'anywhere', minWidth: 140 }}>{group.name}</td>
//                       <td style={{ whiteSpace: 'nowrap' }}>
//                         {group.lines
//                           .map((l) => formatQtyWithUnit(l.available, l.unit))
//                           .join(' / ')}
//                       </td>
//                       <td className="chk">
//                         <input
//                           type="checkbox"
//                           checked={groupSelected}
//                           ref={(el) => {
//                             if (el) el.indeterminate = groupAny && !groupSelected
//                           }}
//                           onChange={(e) => toggleGroup(group, e.target.checked)}
//                           aria-label="Select all units of this product"
//                         />
//                       </td>
//                       <td style={{ whiteSpace: 'nowrap' }}>
//                         <div className="qty-stack">
//                           {group.lines.map((en) => {
//                             const bad = !qtyValid(en) || !qtyWithinStock(en)
//                             return (
//                               <div className="qty-item" key={en.key}>
//                                 <label
//                                   className={`qty-input ${en.selected ? '' : 'qty-locked'}`}
//                                   style={en.selected && bad ? { borderColor: 'var(--red)' } : undefined}
//                                   title={en.selected ? undefined : 'Tick the entry to edit the quantity'}
//                                 >
//                                   <input
//                                     inputMode="decimal"
//                                     value={en.quantity}
//                                     onChange={(e) => patchEdit(en.key, { quantity: e.target.value })}
//                                     aria-label={`Bill quantity (${en.unit})`}
//                                     disabled={!en.selected}
//                                   />
//                                   <span>{en.unit}</span>
//                                 </label>
//                               </div>
//                             )
//                           })}
//                         </div>
//                       </td>
//                     </tr>
//                   )
//                 })}
//               </tbody>
//             </table>
//           </div>
//           <TableState
//             loading={loading && entries.length === 0}
//             error={error}
//             empty={!loading && !error && entries.length === 0}
//             emptyText="No stock available. Add stock on the Entry page first."
//             onRetry={reload}
//           />
//         </div>

//         {billError && <div className="form-error">{billError}</div>}

//         <div className="bill-bar">
//           <span className="pill pill-amber">Selected Entries: {selected.length}</span>
//           <span className="pill pill-green">Total Quantity: {formatQty(totalQuantity)}</span>

//           <button
//             type="button"
//             className="btn btn-outline"
//             onClick={exportCsv}
//             disabled={entries.length === 0}
//             title="Download the stock list as CSV"
//           >
//             <Download size={16} />
//             Export CSV
//           </button>

//           <button
//             type="button"
//             className="btn btn-outline"
//             onClick={openPrintMenu}
//             disabled={selected.length === 0 && !lastBill && entries.length === 0}
//             aria-label="Print"
//             title={
//               selected.length > 0
//                 ? 'Print / share the selected entries'
//                 : lastBill
//                   ? `Print / share voucher ${lastVoucher}`
//                   : 'Print / share all entries in the list'
//             }
//           >
//             <Printer size={18} />
//           </button>

//           <div className="bill-note">
//             Voucher ID is generated on Submit Billing
//             {lastVoucher && <strong>Last: {lastVoucher}</strong>}
//           </div>
//           <button
//             type="button"
//             className="btn btn-success"
//             disabled={submitting || selected.length === 0}
//             onClick={handleSubmitBilling}
//           >
//             {submitting && <span className="spinner" />}
//             Submit Billing
//           </button>
//         </div>
//       </div>

//       {printBill && (
//         <PdfActionsModal title="Print voucher" build={buildPdf} onClose={() => setPrintBill(null)} />
//       )}
//     </>
//   )
// }






// import { useEffect, useMemo, useState } from 'react'
// import { Calendar, CheckCircle2, Clock, Download, Printer, Receipt, X } from 'lucide-react'
// import PdfActionsModal from '../components/PdfActionsModal'
// import TableState from '../components/TableState'
// import useAsyncData from '../hooks/useAsyncData'
// import useToast from '../hooks/useToast'
// import useNow from '../hooks/useNow'
// import { getProducts } from '../services/productsService'
// import { getUnits } from '../services/unitsService'
// import { getStock } from '../services/stockService'
// import { createBilling } from '../services/vouchersService'
// import { getErrorMessage } from '../services/api'
// import { formatDate, formatQty, formatQtyWithUnit, formatTime, formatVoucher } from '../utils/format'
// import { buildVoucherPdf, getPaperSize } from '../utils/voucherPdf'
// import { downloadCsv, todayStamp } from '../utils/pdfActions'

// const load = () => Promise.all([getProducts(), getUnits(), getStock()])

// const QTY_RE = /^\d+(\.\d{1,3})?$/ // up to 3 decimals, any unit

// // One stock line = one product in one unit. Units are never converted.
// const rowKey = (productId, unitId) => `${productId}:${unitId}`

// /* ------------------------------------------------------------------ */
// /* Popup shown right after "Submit Billing" succeeds.                  */
// /* Shows the created voucher number + a Print button (same print      */
// /* popup as the Reports voucher card: Print / Download / Share).       */
// /* bill: { voucherNumber, date, items: [{ name, quantity, unit }] }    */
// /* ------------------------------------------------------------------ */
// function VoucherCreatedModal({ bill, paper, onClose }) {
//   const [printOpen, setPrintOpen] = useState(false)

//   // While the print popup is open it handles Esc / outside clicks itself.
//   useEffect(() => {
//     const onKey = (e) => {
//       if (e.key === 'Escape' && !printOpen) onClose()
//     }
//     window.addEventListener('keydown', onKey)
//     return () => window.removeEventListener('keydown', onKey)
//   }, [onClose, printOpen])

//   // Called once when the print popup opens.
//   const buildPdf = () =>
//     buildVoucherPdf({
//       voucherNumber: bill.voucherNumber,
//       date: bill.date,
//       items: bill.items,
//       paper,
//     })

//   return (
//     <div
//       className="vm-backdrop"
//       onMouseDown={(e) => {
//         if (e.target === e.currentTarget && !printOpen) onClose()
//       }}
//     >
//       <div className="vm-card" role="dialog" aria-modal="true" aria-label="Voucher created">
//         <div className="vm-head">
//           <div className="vm-title">
//             <div className="vm-icon vm-icon-success">
//               <CheckCircle2 size={22} />
//             </div>
//             <div>
//               <h3>Voucher {formatVoucher(bill.voucherNumber)} Created</h3>
//               <p>Billing submitted successfully</p>
//             </div>
//           </div>

//           <button type="button" className="vm-close" onClick={onClose} aria-label="Close">
//             <X size={18} />
//           </button>
//         </div>

//         <div className="vm-body">
//           <div className="vm-meta">
//             <div>
//               <span className="vm-label">Voucher ID</span>
//               <div className="vm-value">{formatVoucher(bill.voucherNumber)}</div>
//             </div>
//             <div>
//               <span className="vm-label">Date</span>
//               <div className="vm-value">{formatDate(bill.date)}</div>
//             </div>
//           </div>

//           <div className="vm-lines">
//             <div className="vm-line vm-line-head">
//               <span>Product</span>
//               <span style={{ textAlign: 'right' }}>Billed Quantity</span>
//             </div>

//             {bill.items.map((it, i) => (
//               <div className="vm-line" key={`${it.name}-${it.unit}-${i}`}>
//                 <b>{it.name}</b>
//                 <span style={{ textAlign: 'right', fontWeight: 700 }}>
//                   {formatQtyWithUnit(it.quantity, it.unit)}
//                 </span>
//               </div>
//             ))}

//             <div className="vm-line vm-line-total">
//               <b>Total Items</b>
//               <span style={{ textAlign: 'right', fontWeight: 750 }}>{bill.items.length}</span>
//             </div>
//           </div>
//         </div>

//         <div className="vm-foot">
//           <div className="vm-print">
//             <button
//               type="button"
//               className="vm-btn"
//               onClick={() => setPrintOpen(true)}
//               aria-label="Print voucher"
//               title="Print / download / share voucher"
//             >
//               <Printer size={17} />
//               Print
//             </button>
//           </div>

//           <button type="button" className="vm-btn primary" onClick={onClose}>
//             Close
//           </button>
//         </div>
//       </div>

//       {printOpen && (
//         <PdfActionsModal
//           title={`Print voucher ${formatVoucher(bill.voucherNumber)}`}
//           build={buildPdf}
//           onClose={() => setPrintOpen(false)}
//         />
//       )}
//     </div>
//   )
// }

// /*
//  * BILLING page.
//  *  - The list is the stock balance (same numbers as the Stock page).
//  *  - Same product = one table row. Its units are shown in "Available" separated by " / ",
//  *    and every unit has its own Bill Quantity box (side by side).
//  *  - "Bill Quantity" is editable (default = everything available) once its entry is ticked.
//  *    Any unit allows up to 3 decimals.
//  *  - Each unit has its own tick box, so one unit can be billed on its own.
//  *    The checkbox column ticks / unticks all units of that product at once.
//  *  - Tick the entries to bill, then "Submit Billing" creates the voucher and opens a
//  *    popup with the created voucher number and a Print button.
//  *  - Print makes the voucher PDF (A4 / A5).
//  * Stock is added on the separate Entry page.
//  */
// export default function Billing() {
//   const toast = useToast()
//   const now = useNow()

//   const { data, loading, error, reload } = useAsyncData(load)
//   const [products, units, stock] = data ?? [[], [], []]
//   const unitName = useMemo(() => Object.fromEntries(units.map((u) => [u.id, u.unit_name])), [units])
//   const productById = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products])

//   // Stock balance rows: one per product + unit that still has stock.
//   const rows = useMemo(
//     () =>
//       stock
//         .filter((s) => Number(s.remaining_stock) > 0 && productById[s.product_id]?.is_active !== false)
//         .map((s) => {
//           const unitId = s.unit_id ?? productById[s.product_id]?.unit_id
//           const unit = unitName[unitId] ?? ''
//           return {
//             key: rowKey(s.product_id, unitId),
//             productId: s.product_id,
//             unitId,
//             name: s.product_name ?? productById[s.product_id]?.product_name ?? `#${s.product_id}`,
//             unit,
//             available: Number(s.remaining_stock),
//           }
//         }),
//     [stock, productById, unitName],
//   )

//   // Per-row edits: { [rowKey]: { quantity?, selected? } }
//   const [edits, setEdits] = useState({})
//   const patchEdit = (key, patch) =>
//     setEdits((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }))

//   const entries = rows.map((r) => {
//     const e = edits[r.key] ?? {}
//     return { ...r, quantity: e.quantity ?? String(r.available), selected: Boolean(e.selected) }
//   })

//   // Same product (in different units) is shown as ONE table row.
//   const groups = []
//   const groupIndex = {}
//   entries.forEach((en) => {
//     if (!(en.productId in groupIndex)) {
//       groupIndex[en.productId] = groups.length
//       groups.push({ productId: en.productId, name: en.name, lines: [] })
//     }
//     groups[groupIndex[en.productId]].lines.push(en)
//   })

//   const [submitting, setSubmitting] = useState(false)
//   const [lastVoucher, setLastVoucher] = useState('')
//   const [lastBill, setLastBill] = useState(null) // last submitted voucher, used by Print
//   const [billError, setBillError] = useState('')
//   const [paper] = useState(getPaperSize) // paper size is no longer chosen on this page
//   const [printBill, setPrintBill] = useState(null) // bill waiting in the print popup
//   const [createdBill, setCreatedBill] = useState(null) // popup shown after Submit Billing

//   const qtyValid = (e) => {
//     const q = String(e.quantity).trim()
//     return QTY_RE.test(q) && Number(q) > 0
//   }
//   const qtyWithinStock = (e) => Number(e.quantity) <= e.available
//   const selected = entries.filter((e) => e.selected)
//   const totalQuantity = selected.reduce((sum, e) => sum + (qtyValid(e) ? Number(e.quantity) : 0), 0)
//   const allSelected = entries.length > 0 && selected.length === entries.length

//   // Untick = quantity goes back to the full available amount.
//   const toggleRow = (key, checked) =>
//     patchEdit(key, checked ? { selected: true } : { selected: false, quantity: undefined })

//   // Checkbox column: tick / untick every unit of one product.
//   const toggleGroup = (group, checked) =>
//     setEdits((prev) => {
//       const next = { ...prev }
//       group.lines.forEach((l) => {
//         next[l.key] = checked
//           ? { ...next[l.key], selected: true }
//           : { ...next[l.key], selected: false, quantity: undefined }
//       })
//       return next
//     })

//   const toggleAll = (checked) =>
//     setEdits((prev) => {
//       const next = { ...prev }
//       rows.forEach((r) => {
//         next[r.key] = checked
//           ? { ...next[r.key], selected: true }
//           : { ...next[r.key], selected: false, quantity: undefined }
//       })
//       return next
//     })

//   const validateSelected = () => {
//     if (selected.length === 0) {
//       toast.error('Select at least one entry.')
//       return false
//     }
//     const invalid = selected.find((e) => !qtyValid(e))
//     if (invalid) {
//       toast.error(`${invalid.name}: enter a quantity greater than 0 (up to 3 decimals).`)
//       return false
//     }
//     const over = selected.find((e) => !qtyWithinStock(e))
//     if (over) {
//       toast.error(`${over.name}: you can bill at most ${formatQtyWithUnit(over.available, over.unit)}.`)
//       return false
//     }
//     return true
//   }

//   const handleSubmitBilling = async () => {
//     if (submitting || !validateSelected()) return
//     const billedKeys = selected.map((e) => e.key)
//     const billedItems = selected.map((e) => ({
//       name: e.name,
//       quantity: Number(e.quantity),
//       unit: e.unit,
//     }))

//     setSubmitting(true)
//     setBillError('')
//     try {
//       const voucher = await createBilling(
//         selected.map((e) => ({
//           product_id: e.productId,
//           unit_id: e.unitId,
//           quantity: Number(e.quantity),
//         })),
//       )
//       const label = formatVoucher(voucher.voucher_number)
//       const bill = {
//         voucherNumber: voucher.voucher_number,
//         date: voucher.voucher_date ?? new Date(),
//         items: billedItems,
//       }
//       setLastVoucher(label)
//       setLastBill(bill)
//       setCreatedBill(bill) // open the "voucher created" popup with the Print button
//       // Reset the billed rows; whatever is left in stock shows again, unticked.
//       setEdits((prev) => {
//         const next = { ...prev }
//         billedKeys.forEach((key) => delete next[key])
//         return next
//       })
//       toast.success(`Billing submitted. Voucher ${label} created.`)
//       reload()
//     } catch (err) {
//       const message = getErrorMessage(err)
//       setBillError(message)
//       toast.error(message)
//     } finally {
//       setSubmitting(false)
//     }
//   }

//   const toPrintItems = (list) =>
//     list.map((e) => ({ name: e.name, quantity: Number(e.quantity), unit: e.unit }))

//   // Which bill to print: ticked entries -> last submitted voucher -> every entry in the list.
//   // Entries printed before billing are a draft: they have no voucher ID yet.
//   const resolveBill = () => {
//     if (selected.length > 0) {
//       if (!validateSelected()) return null
//       return { voucherNumber: null, date: new Date(), items: toPrintItems(selected) }
//     }
//     if (lastBill) return lastBill
//     if (entries.length > 0) {
//       if (entries.some((e) => !qtyValid(e) || !qtyWithinStock(e))) {
//         toast.error('Check the bill quantities before printing.')
//         return null
//       }
//       return { voucherNumber: null, date: new Date(), items: toPrintItems(entries) }
//     }
//     return null
//   }

//   // The printer icon opens a small menu: Print / Download / Share.
//   const openPrintMenu = () => {
//     const bill = resolveBill()
//     if (bill) setPrintBill(bill)
//   }

//   // Export the Available Stock list (with the bill quantities and ticks) as CSV.
//   const exportCsv = () => {
//     if (entries.length === 0) {
//       toast.error('There is nothing to export.')
//       return
//     }

//     downloadCsv(`mothys-billing-${todayStamp()}.csv`, [
//       ['S.No', 'Product', 'Unit', 'Available Quantity', 'Bill Quantity', 'Selected'],
//       ...entries.map((en, i) => [
//         i + 1,
//         en.name,
//         en.unit,
//         en.available,
//         en.quantity,
//         en.selected ? 'Yes' : 'No',
//       ]),
//     ])
//   }

//   // Called once when the print popup opens (Print / Download / Share live in PdfActionsModal).
//   const buildPdf = () => buildVoucherPdf({ ...printBill, paper })

//   return (
//     <>
//       <style>{`
//         .qty-input.qty-locked {
//           opacity: .55;
//           background: #f1f5f9;
//         }

//         .qty-input.qty-locked input {
//           cursor: not-allowed;
//         }

//         .qty-stack {
//           display: flex;
//           flex-direction: row;
//           flex-wrap: nowrap;
//           align-items: center;
//           gap: 10px;
//           padding: 2px 0;
//         }

//         .qty-item {
//           display: flex;
//           align-items: center;
//           gap: 4px;
//           flex: 0 0 auto;
//         }

//         .qty-stack .qty-input {
//           flex: 0 0 auto;
//           width: 104px;
//           min-width: 0;
//           height: 34px;
//           padding: 0 8px;
//           font-size: 13px;
//         }

//         .qty-stack .qty-input input {
//           width: 100%;
//           min-width: 0;
//           font-size: 13px;
//         }

//         .qty-stack .qty-input span {
//           font-size: 12px;
//           white-space: nowrap;
//         }

//         /* ---------- Voucher created popup (same look as the Reports voucher card) ---------- */
//         .vm-backdrop {
//           position: fixed;
//           inset: 0;
//           z-index: 1000;
//           display: grid;
//           place-items: center;
//           padding: 16px;
//           background: rgba(15, 23, 42, .45);
//           animation: vmFade .15s ease;
//         }

//         @keyframes vmFade {
//           from { opacity: 0; }
//           to { opacity: 1; }
//         }

//         .vm-card {
//           width: 100%;
//           max-width: 560px;
//           max-height: 90vh;
//           display: flex;
//           flex-direction: column;
//           background: #fff;
//           border-radius: 16px;
//           overflow: hidden;
//           box-shadow: 0 20px 50px rgba(15, 23, 42, .25);
//         }

//         .vm-head {
//           display: flex;
//           align-items: center;
//           justify-content: space-between;
//           gap: 12px;
//           padding: 18px 22px;
//           border-bottom: 1px solid #e5eaf1;
//         }

//         .vm-title {
//           display: flex;
//           align-items: center;
//           gap: 12px;
//           min-width: 0;
//         }

//         .vm-icon {
//           flex: 0 0 42px;
//           width: 42px;
//           height: 42px;
//           display: grid;
//           place-items: center;
//           border-radius: 11px;
//           background: #edf2ff;
//           color: #2861e9;
//         }

//         .vm-icon-success {
//           background: #e7f7ee;
//           color: #0caa58;
//         }

//         .vm-title h3 {
//           margin: 0;
//           font-size: 16px;
//           font-weight: 750;
//           color: #1b2947;
//         }

//         .vm-title p {
//           margin: 4px 0 0;
//           font-size: 12px;
//           color: #71809a;
//         }

//         .vm-close {
//           width: 34px;
//           height: 34px;
//           display: grid;
//           place-items: center;
//           border: 0;
//           border-radius: 9px;
//           background: #f1f5fa;
//           color: #52627e;
//           cursor: pointer;
//         }

//         .vm-close:hover {
//           background: #e5edfa;
//           color: #2458db;
//         }

//         .vm-body {
//           padding: 20px 22px;
//           overflow-y: auto;
//         }

//         .vm-label {
//           display: block;
//           margin-bottom: 8px;
//           font-size: 12px;
//           font-weight: 700;
//           color: #52627e;
//         }

//         .vm-meta {
//           display: grid;
//           grid-template-columns: 1fr 1fr;
//           gap: 16px;
//           margin-bottom: 20px;
//         }

//         .vm-value {
//           font-size: 14px;
//           font-weight: 700;
//           color: #1b2947;
//         }

//         .vm-lines {
//           border: 1px solid #e5eaf1;
//           border-radius: 12px;
//           overflow: hidden;
//         }

//         .vm-line {
//           display: grid;
//           grid-template-columns: 1fr 150px;
//           align-items: center;
//           gap: 12px;
//           padding: 12px 16px;
//           border-top: 1px solid #edf0f5;
//           font-size: 13px;
//           color: #293955;
//         }

//         .vm-line:first-child {
//           border-top: 0;
//         }

//         .vm-line-head {
//           background: #f7f9fc;
//           color: #65748e;
//           font-size: 10px;
//           font-weight: 750;
//           letter-spacing: .55px;
//           text-transform: uppercase;
//         }

//         .vm-line-total {
//           background: #f7f9fc;
//         }

//         .vm-line b {
//           font-weight: 700;
//           color: #1d2c49;
//         }

//         .vm-foot {
//           display: flex;
//           flex-wrap: wrap;
//           justify-content: flex-end;
//           align-items: center;
//           gap: 10px;
//           padding: 14px 22px;
//           border-top: 1px solid #e5eaf1;
//         }

//         .vm-print {
//           display: inline-flex;
//           align-items: center;
//           gap: 8px;
//           margin-right: auto;
//         }

//         .vm-btn {
//           min-height: 40px;
//           padding: 0 18px;
//           display: inline-flex;
//           align-items: center;
//           gap: 8px;
//           border: 1px solid #dce3ed;
//           border-radius: 9px;
//           background: #fff;
//           color: #52627e;
//           font-size: 13px;
//           font-weight: 650;
//           cursor: pointer;
//         }

//         .vm-btn:hover {
//           background: #f6f8fc;
//           color: #2458db;
//         }

//         .vm-btn.primary {
//           background: #2458db;
//           border-color: #2458db;
//           color: #fff;
//         }

//         .vm-btn.primary:hover {
//           background: #1747c2;
//         }

//         @media (max-width: 700px) {
//           .vm-meta {
//             grid-template-columns: 1fr;
//           }

//           .vm-line {
//             grid-template-columns: 1fr;
//             gap: 8px;
//           }

//           .vm-print {
//             width: 100%;
//             margin-right: 0;
//           }

//           .vm-print .vm-btn {
//             flex: 1;
//             justify-content: center;
//           }
//         }
//       `}</style>

//       <div className="page-head">
//         <h1>Billing</h1>
//         <div className="page-head-tools">
//           <span className="chip">
//             <Calendar size={16} />
//             {formatDate(now)}
//           </span>
//           <span className="chip">
//             <Clock size={16} />
//             {formatTime(now)}
//           </span>
//         </div>
//       </div>

//       <div className="stack">
//         <div className="table-card">
//           <div className="report-head">
//             <span>Available Stock</span>
//           </div>
//           <div className="table-scroll">
//             <table className="data">
//               <thead>
//                 <tr>
//                   <th style={{ width: 60 }}>S.No</th>
//                   <th style={{ width: 140 }}>Product</th>
//                   <th>Available</th>
//                   <th className="chk" style={{ width: 48 }}>
//                     <input
//                       type="checkbox"
//                       checked={allSelected}
//                       onChange={(e) => toggleAll(e.target.checked)}
//                       aria-label="Select all entries"
//                       disabled={entries.length === 0}
//                     />
//                   </th>
//                   <th style={{ whiteSpace: 'nowrap' }}>Bill Quantity</th>
//                 </tr>
//               </thead>
//               <tbody>
//                 {groups.map((group, i) => {
//                   const groupSelected = group.lines.every((l) => l.selected)
//                   const groupAny = group.lines.some((l) => l.selected)
//                   return (
//                     <tr key={group.productId} className={groupAny ? 'row-selected' : ''}>
//                       <td>{i + 1}</td>
//                       <td style={{ overflowWrap: 'anywhere', minWidth: 140 }}>{group.name}</td>
//                       <td style={{ whiteSpace: 'nowrap' }}>
//                         {group.lines
//                           .map((l) => formatQtyWithUnit(l.available, l.unit))
//                           .join(' / ')}
//                       </td>
//                       <td className="chk">
//                         <input
//                           type="checkbox"
//                           checked={groupSelected}
//                           ref={(el) => {
//                             if (el) el.indeterminate = groupAny && !groupSelected
//                           }}
//                           onChange={(e) => toggleGroup(group, e.target.checked)}
//                           aria-label="Select all units of this product"
//                         />
//                       </td>
//                       <td style={{ whiteSpace: 'nowrap' }}>
//                         <div className="qty-stack">
//                           {group.lines.map((en) => {
//                             const bad = !qtyValid(en) || !qtyWithinStock(en)
//                             return (
//                               <div className="qty-item" key={en.key}>
//                                 <label
//                                   className={`qty-input ${en.selected ? '' : 'qty-locked'}`}
//                                   style={en.selected && bad ? { borderColor: 'var(--red)' } : undefined}
//                                   title={en.selected ? undefined : 'Tick the entry to edit the quantity'}
//                                 >
//                                   <input
//                                     inputMode="decimal"
//                                     value={en.quantity}
//                                     onChange={(e) => patchEdit(en.key, { quantity: e.target.value })}
//                                     aria-label={`Bill quantity (${en.unit})`}
//                                     disabled={!en.selected}
//                                   />
//                                   <span>{en.unit}</span>
//                                 </label>
//                               </div>
//                             )
//                           })}
//                         </div>
//                       </td>
//                     </tr>
//                   )
//                 })}
//               </tbody>
//             </table>
//           </div>
//           <TableState
//             loading={loading && entries.length === 0}
//             error={error}
//             empty={!loading && !error && entries.length === 0}
//             emptyText="No stock available. Add stock on the Entry page first."
//             onRetry={reload}
//           />
//         </div>

//         {billError && <div className="form-error">{billError}</div>}

//         <div className="bill-bar">
//           <span className="pill pill-amber">Selected Entries: {selected.length}</span>
//           <span className="pill pill-green">Total Quantity: {formatQty(totalQuantity)}</span>

//           <button
//             type="button"
//             className="btn btn-outline"
//             onClick={exportCsv}
//             disabled={entries.length === 0}
//             title="Download the stock list as CSV"
//           >
//             <Download size={16} />
//             Export CSV
//           </button>

//           <button
//             type="button"
//             className="btn btn-outline"
//             onClick={openPrintMenu}
//             disabled={selected.length === 0 && !lastBill && entries.length === 0}
//             aria-label="Print"
//             title={
//               selected.length > 0
//                 ? 'Print / share the selected entries'
//                 : lastBill
//                   ? `Print / share voucher ${lastVoucher}`
//                   : 'Print / share all entries in the list'
//             }
//           >
//             <Printer size={18} />
//           </button>

//           <div className="bill-note">
//             Voucher ID is generated on Submit Billing
//             {lastVoucher && <strong>Last: {lastVoucher}</strong>}
//           </div>
//           <button
//             type="button"
//             className="btn btn-success"
//             disabled={submitting || selected.length === 0}
//             onClick={handleSubmitBilling}
//           >
//             {submitting && <span className="spinner" />}
//             Submit Billing
//           </button>
//         </div>
//       </div>

//       {printBill && (
//         <PdfActionsModal title="Print voucher" build={buildPdf} onClose={() => setPrintBill(null)} />
//       )}

//       {createdBill && (
//         <VoucherCreatedModal
//           bill={createdBill}
//           paper={paper}
//           onClose={() => setCreatedBill(null)}
//         />
//       )}
//     </>
//   )
// }

  // import { useEffect, useMemo, useState } from 'react'
  // import { Calendar, CheckCircle2, Clock, Download, Printer, Receipt, X } from 'lucide-react'
  // import PdfActionsModal from '../components/PdfActionsModal'
  // import TableState from '../components/TableState'
  // import useAsyncData from '../hooks/useAsyncData'
  // import useToast from '../hooks/useToast'
  // import useNow from '../hooks/useNow'
  // import { getProducts } from '../services/productsService'
  // import { getUnits } from '../services/unitsService'
  // import { getStock } from '../services/stockService'
  // import { createBilling } from '../services/vouchersService'
  // import { getErrorMessage } from '../services/api'
  // import { formatDate, formatQty, formatQtyWithUnit, formatTime, formatVoucher } from '../utils/format'
  // import { buildVoucherPdf, getPaperSize } from '../utils/voucherPdf'
  // import { downloadCsv, todayStamp } from '../utils/pdfActions'

  // const load = () => Promise.all([getProducts(), getUnits(), getStock()])

  // const QTY_RE = /^\d+(\.\d{1,3})?$/ // up to 3 decimals, any unit

  // // One stock line = one product in one unit. Units are never converted.
  // const rowKey = (productId, unitId) => `${productId}:${unitId}`

  // /* ------------------------------------------------------------------ */
  // /* Popup shown right after "Submit Billing" succeeds.                  */
  // /* Shows the created voucher number + a Print button (same print      */
  // /* popup as the Reports voucher card: Print / Download / Share).       */
  // /* bill: { voucherNumber, date, items: [{ name, quantity, unit }] }    */
  // /* ------------------------------------------------------------------ */
  // function VoucherCreatedModal({ bill, paper, onClose }) {
  //   const [printOpen, setPrintOpen] = useState(false)

  //   // While the print popup is open it handles Esc / outside clicks itself.
  //   useEffect(() => {
  //     const onKey = (e) => {
  //       if (e.key === 'Escape' && !printOpen) onClose()
  //     }
  //     window.addEventListener('keydown', onKey)
  //     return () => window.removeEventListener('keydown', onKey)
  //   }, [onClose, printOpen])

  //   // Called once when the print popup opens.
  //   const buildPdf = () =>
  //     buildVoucherPdf({
  //       voucherNumber: bill.voucherNumber,
  //       date: bill.date,
  //       items: bill.items,
  //       paper,
  //     })

  //   return (
  //     <div
  //       className="vm-backdrop"
  //       onMouseDown={(e) => {
  //         if (e.target === e.currentTarget && !printOpen) onClose()
  //       }}
  //     >
  //       <div className="vm-card" role="dialog" aria-modal="true" aria-label="Voucher created">
  //         <div className="vm-head">
  //           <div className="vm-title">
  //             <div className="vm-icon vm-icon-success">
  //               <CheckCircle2 size={22} />
  //             </div>
  //             <div>
  //               <h3>Voucher {formatVoucher(bill.voucherNumber)} Created</h3>
  //               <p>Billing submitted successfully</p>
  //             </div>
  //           </div>

  //           <button type="button" className="vm-close" onClick={onClose} aria-label="Close">
  //             <X size={18} />
  //           </button>
  //         </div>

  //         <div className="vm-body">
  //           <div className="vm-meta">
  //             <div>
  //               <span className="vm-label">Voucher ID</span>
  //               <div className="vm-value">{formatVoucher(bill.voucherNumber)}</div>
  //             </div>
  //             <div>
  //               <span className="vm-label">Date</span>
  //               <div className="vm-value">{formatDate(bill.date)}</div>
  //             </div>
  //           </div>

  //           <div className="vm-lines">
  //             <div className="vm-line vm-line-head">
  //               <span>Product</span>
  //               <span style={{ textAlign: 'right' }}>Billed Quantity</span>
  //             </div>

  //             {bill.items.map((it, i) => (
  //               <div className="vm-line" key={`${it.name}-${it.unit}-${i}`}>
  //                 <b>{it.name}</b>
  //                 <span style={{ textAlign: 'right', fontWeight: 700 }}>
  //                   {formatQtyWithUnit(it.quantity, it.unit)}
  //                 </span>
  //               </div>
  //             ))}

  //             <div className="vm-line vm-line-total">
  //               <b>Total Items</b>
  //               <span style={{ textAlign: 'right', fontWeight: 750 }}>{bill.items.length}</span>
  //             </div>
  //           </div>
  //         </div>

  //         <div className="vm-foot">
  //           <div className="vm-print">
  //             <button
  //               type="button"
  //               className="vm-btn"
  //               onClick={() => setPrintOpen(true)}
  //               aria-label="Print voucher"
  //               title="Print / download / share voucher"
  //             >
  //               <Printer size={17} />
  //               Print
  //             </button>
  //           </div>

  //           <button type="button" className="vm-btn primary" onClick={onClose}>
  //             Close
  //           </button>
  //         </div>
  //       </div>

  //       {printOpen && (
  //         <PdfActionsModal
  //           title={`Print voucher ${formatVoucher(bill.voucherNumber)}`}
  //           build={buildPdf}
  //           onClose={() => setPrintOpen(false)}
  //         />
  //       )}
  //     </div>
  //   )
  // }

  // /*
  // * BILLING page.
  // *  - The list is the stock balance (same numbers as the Stock page).
  // *  - Same product = one table row. Its units are shown in "Available" separated by " / ",
  // *    and every unit has its own Bill Quantity box (side by side).
  // *  - Tick the product checkbox to unlock its Bill Quantity boxes (up to 3 decimals).
  // *    Every box shows its value (full available stock).
  // *    One-unit product: billed in full unless you edit the box.
  // *    Product with 2+ units: only the unit(s) you EDIT are billed; units you do not touch
  // *    (e.g. PCS) are NOT billed and stay in stock.
  // *  - The header checkbox ticks everything and fills the full available amount.
  // *  - Tick the entries to bill, then "Submit Billing" creates the voucher and opens a
  // *    popup with the created voucher number and a Print button.
  // *  - Print makes the voucher PDF (A4 / A5).
  // * Stock is added on the separate Entry page.
  // */
  // export default function Billing() {
  //   const toast = useToast()
  //   const now = useNow()

  //   const { data, loading, error, reload } = useAsyncData(load)
  //   const [products, units, stock] = data ?? [[], [], []]
  //   const unitName = useMemo(() => Object.fromEntries(units.map((u) => [u.id, u.unit_name])), [units])
  //   const productById = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products])

  //   // Stock balance rows: one per product + unit that still has stock.
  //   const rows = useMemo(
  //     () =>
  //       stock
  //         .filter((s) => Number(s.remaining_stock) > 0 && productById[s.product_id]?.is_active !== false)
  //         .map((s) => {
  //           const unitId = s.unit_id ?? productById[s.product_id]?.unit_id
  //           const unit = unitName[unitId] ?? ''
  //           return {
  //             key: rowKey(s.product_id, unitId),
  //             productId: s.product_id,
  //             unitId,
  //             name: s.product_name ?? productById[s.product_id]?.product_name ?? `#${s.product_id}`,
  //             unit,
  //             available: Number(s.remaining_stock),
  //           }
  //         }),
  //     [stock, productById, unitName],
  //   )

  //   // Per-row edits: { [rowKey]: { quantity?, selected? } }
  //   const [edits, setEdits] = useState({})
  //   const patchEdit = (key, patch) =>
  //     setEdits((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }))

  //   const entries = rows.map((r) => {
  //     const e = edits[r.key] ?? {}
  //     // Every box always shows its value (default = full available stock).
  //     return {
  //       ...r,
  //       quantity: e.quantity ?? String(r.available),
  //       selected: Boolean(e.selected),
  //       touched: Boolean(e.touched), // the person typed in this box
  //     }
  //   })

  //   // Same product (in different units) is shown as ONE table row.
  //   const groups = []
  //   const groupIndex = {}
  //   entries.forEach((en) => {
  //     if (!(en.productId in groupIndex)) {
  //       groupIndex[en.productId] = groups.length
  //       groups.push({ productId: en.productId, name: en.name, lines: [] })
  //     }
  //     groups[groupIndex[en.productId]].lines.push(en)
  //   })

  //   const [submitting, setSubmitting] = useState(false)
  //   const [lastVoucher, setLastVoucher] = useState('')
  //   const [lastBill, setLastBill] = useState(null) // last submitted voucher, used by Print
  //   const [billError, setBillError] = useState('')
  //   const [paper] = useState(getPaperSize) // paper size is no longer chosen on this page
  //   const [printBill, setPrintBill] = useState(null) // bill waiting in the print popup
  //   const [createdBill, setCreatedBill] = useState(null) // popup shown after Submit Billing

  //   const qtyValid = (e) => {
  //     const q = String(e.quantity).trim()
  //     return QTY_RE.test(q) && Number(q) > 0
  //   }
  //   const qtyWithinStock = (e) => Number(e.quantity) <= e.available
  //   // A unit is billed only when it is ticked AND edited (touched). A unit that was ticked but
  //   // not edited (e.g. PCS) is left alone and stays in stock. Blank / 0 is also not billed.
  //   const isSkipped = (e) => {
  //     if (!e.touched) return true
  //     const q = String(e.quantity).trim()
  //     return q === '' || (QTY_RE.test(q) && Number(q) === 0)
  //   }
  //   const ticked = entries.filter((e) => e.selected) // units of ticked products
  //   const selected = ticked.filter((e) => !isSkipped(e)) // units that will really be billed
  //   const totalQuantity = selected.reduce((sum, e) => sum + (qtyValid(e) ? Number(e.quantity) : 0), 0)
  //   const allSelected = entries.length > 0 && ticked.length === entries.length

  //   // Product checkbox: tick / untick the product. Ticking unlocks all its unit boxes and
  //   // shows their values (full available stock).
  //   //  - product with ONE unit  -> billed in full (edit the box to bill less)
  //   //  - product with 2+ units  -> only the unit(s) you EDIT are billed; the others stay in stock
  //   // Unticking puts everything back to the locked, untouched state.
  //   // Product checkbox: tick / untick the product. Ticking unlocks all its unit boxes and
  // // bills every unit in full (edit a box to bill less; set it to 0 / blank to skip that unit).
  // // Unticking puts everything back to the locked, untouched state.
  // const toggleGroup = (group, checked) =>
  //   setEdits((prev) => {
  //     const next = { ...prev }
  //     group.lines.forEach((l) => {
  //       next[l.key] = checked
  //         ? { selected: true, quantity: undefined, touched: true }   // <-- was: group.lines.length === 1
  //         : { selected: false, quantity: undefined, touched: false }
  //     })
  //     return next
  //   })

  //   // Header checkbox: bill everything in full.
  //   const toggleAll = (checked) =>
  //     setEdits((prev) => {
  //       const next = { ...prev }
  //       rows.forEach((r) => {
  //         next[r.key] = checked
  //           ? { selected: true, quantity: undefined, touched: true }
  //           : { selected: false, quantity: undefined, touched: false }
  //       })
  //       return next
  //     })

  //   const validateSelected = () => {
  //     if (selected.length === 0) {
  //       toast.error('Tick a product and enter a quantity for at least one unit.')
  //       return false
  //     }
  //     const invalid = selected.find((e) => !qtyValid(e))
  //     if (invalid) {
  //       toast.error(`${invalid.name}: enter a quantity greater than 0 (up to 3 decimals).`)
  //       return false
  //     }
  //     const over = selected.find((e) => !qtyWithinStock(e))
  //     if (over) {
  //       toast.error(`${over.name}: you can bill at most ${formatQtyWithUnit(over.available, over.unit)}.`)
  //       return false
  //     }
  //     return true
  //   }

  //   const handleSubmitBilling = async () => {
  //     if (submitting || !validateSelected()) return
  //     const billedKeys = ticked.map((e) => e.key) // reset every unit of the ticked products
  //     const billedItems = selected.map((e) => ({
  //       name: e.name,
  //       quantity: Number(e.quantity),
  //       unit: e.unit,
  //     }))

  //     setSubmitting(true)
  //     setBillError('')
  //     try {
  //       const voucher = await createBilling(
  //         selected.map((e) => ({
  //           product_id: e.productId,
  //           unit_id: e.unitId,
  //           quantity: Number(e.quantity),
  //         })),
  //       )
  //       const label = formatVoucher(voucher.voucher_number)
  //       const bill = {
  //         voucherNumber: voucher.voucher_number,
  //         date: voucher.voucher_date ?? new Date(),
  //         items: billedItems,
  //       }
  //       setLastVoucher(label)
  //       setLastBill(bill)
  //       setCreatedBill(bill) // open the "voucher created" popup with the Print button
  //       // Reset the billed rows; whatever is left in stock shows again, unticked.
  //       setEdits((prev) => {
  //         const next = { ...prev }
  //         billedKeys.forEach((key) => delete next[key])
  //         return next
  //       })
  //       toast.success(`Billing submitted. Voucher ${label} created.`)
  //       reload()
  //     } catch (err) {
  //       const message = getErrorMessage(err)
  //       setBillError(message)
  //       toast.error(message)
  //     } finally {
  //       setSubmitting(false)
  //     }
  //   }

  //   const toPrintItems = (list) =>
  //     list.map((e) => ({ name: e.name, quantity: Number(e.quantity), unit: e.unit }))

  //   // Which bill to print: ticked entries -> last submitted voucher -> every entry in the list.
  //   // Entries printed before billing are a draft: they have no voucher ID yet.
  //   const resolveBill = () => {
  //     if (selected.length > 0) {
  //       if (!validateSelected()) return null
  //       return { voucherNumber: null, date: new Date(), items: toPrintItems(selected) }
  //     }
  //     if (lastBill) return lastBill
  //     if (entries.length > 0) {
  //       if (entries.some((e) => !qtyValid(e) || !qtyWithinStock(e))) {
  //         toast.error('Check the bill quantities before printing.')
  //         return null
  //       }
  //       return { voucherNumber: null, date: new Date(), items: toPrintItems(entries) }
  //     }
  //     return null
  //   }

  //   // The printer icon opens a small menu: Print / Download / Share.
  //   const openPrintMenu = () => {
  //     const bill = resolveBill()
  //     if (bill) setPrintBill(bill)
  //   }

  //   // Export the Available Stock list (with the bill quantities and ticks) as CSV.
  //   const exportCsv = () => {
  //     if (entries.length === 0) {
  //       toast.error('There is nothing to export.')
  //       return
  //     }

  //     downloadCsv(`mothys-billing-${todayStamp()}.csv`, [
  //       ['S.No', 'Product', 'Unit', 'Available Quantity', 'Bill Quantity', 'Selected'],
  //       ...entries.map((en, i) => [
  //         i + 1,
  //         en.name,
  //         en.unit,
  //         en.available,
  //         en.quantity,
  //         en.selected ? 'Yes' : 'No',
  //       ]),
  //     ])
  //   }

  //   // Called once when the print popup opens (Print / Download / Share live in PdfActionsModal).
  //   const buildPdf = () => buildVoucherPdf({ ...printBill, paper })

  //   return (
  //     <>
  //       <style>{`
  //         .qty-input.qty-locked {
  //           opacity: .55;
  //           background: #f1f5f9;
  //         }

  //         /* ticked product, but this unit was not edited -> stays in stock, not billed */
  //         .qty-input.qty-idle {
  //           opacity: .6;
  //         }

  //         .qty-input.qty-locked input {
  //           cursor: not-allowed;
  //         }

  //         .qty-stack {
  //           display: flex;
  //           flex-direction: row;
  //           flex-wrap: nowrap;
  //           align-items: center;
  //           gap: 10px;
  //           padding: 2px 0;
  //         }

  //         .qty-item {
  //           display: flex;
  //           align-items: center;
  //           gap: 4px;
  //           flex: 0 0 auto;
  //         }

  //         .qty-stack .qty-input {
  //           flex: 0 0 auto;
  //           width: 104px;
  //           min-width: 0;
  //           height: 34px;
  //           padding: 0 8px;
  //           font-size: 13px;
  //         }

  //         .qty-stack .qty-input input {
  //           width: 100%;
  //           min-width: 0;
  //           font-size: 13px;
  //         }

  //         .qty-stack .qty-input span {
  //           font-size: 12px;
  //           white-space: nowrap;
  //         }

  //         /* ---------- Voucher created popup (same look as the Reports voucher card) ---------- */
  //         .vm-backdrop {
  //           position: fixed;
  //           inset: 0;
  //           z-index: 1000;
  //           display: grid;
  //           place-items: center;
  //           padding: 16px;
  //           background: rgba(15, 23, 42, .45);
  //           animation: vmFade .15s ease;
  //         }

  //         @keyframes vmFade {
  //           from { opacity: 0; }
  //           to { opacity: 1; }
  //         }

  //         .vm-card {
  //           width: 100%;
  //           max-width: 560px;
  //           max-height: 90vh;
  //           display: flex;
  //           flex-direction: column;
  //           background: #fff;
  //           border-radius: 16px;
  //           overflow: hidden;
  //           box-shadow: 0 20px 50px rgba(15, 23, 42, .25);
  //         }

  //         .vm-head {
  //           display: flex;
  //           align-items: center;
  //           justify-content: space-between;
  //           gap: 12px;
  //           padding: 18px 22px;
  //           border-bottom: 1px solid #e5eaf1;
  //         }

  //         .vm-title {
  //           display: flex;
  //           align-items: center;
  //           gap: 12px;
  //           min-width: 0;
  //         }

  //         .vm-icon {
  //           flex: 0 0 42px;
  //           width: 42px;
  //           height: 42px;
  //           display: grid;
  //           place-items: center;
  //           border-radius: 11px;
  //           background: #edf2ff;
  //           color: #2861e9;
  //         }

  //         .vm-icon-success {
  //           background: #e7f7ee;
  //           color: #0caa58;
  //         }

  //         .vm-title h3 {
  //           margin: 0;
  //           font-size: 16px;
  //           font-weight: 750;
  //           color: #1b2947;
  //         }

  //         .vm-title p {
  //           margin: 4px 0 0;
  //           font-size: 12px;
  //           color: #71809a;
  //         }

  //         .vm-close {
  //           width: 34px;
  //           height: 34px;
  //           display: grid;
  //           place-items: center;
  //           border: 0;
  //           border-radius: 9px;
  //           background: #f1f5fa;
  //           color: #52627e;
  //           cursor: pointer;
  //         }

  //         .vm-close:hover {
  //           background: #e5edfa;
  //           color: #2458db;
  //         }

  //         .vm-body {
  //           padding: 20px 22px;
  //           overflow-y: auto;
  //         }

  //         .vm-label {
  //           display: block;
  //           margin-bottom: 8px;
  //           font-size: 12px;
  //           font-weight: 700;
  //           color: #52627e;
  //         }

  //         .vm-meta {
  //           display: grid;
  //           grid-template-columns: 1fr 1fr;
  //           gap: 16px;
  //           margin-bottom: 20px;
  //         }

  //         .vm-value {
  //           font-size: 14px;
  //           font-weight: 700;
  //           color: #1b2947;
  //         }

  //         .vm-lines {
  //           border: 1px solid #e5eaf1;
  //           border-radius: 12px;
  //           overflow: hidden;
  //         }

  //         .vm-line {
  //           display: grid;
  //           grid-template-columns: 1fr 150px;
  //           align-items: center;
  //           gap: 12px;
  //           padding: 12px 16px;
  //           border-top: 1px solid #edf0f5;
  //           font-size: 13px;
  //           color: #293955;
  //         }

  //         .vm-line:first-child {
  //           border-top: 0;
  //         }

  //         .vm-line-head {
  //           background: #f7f9fc;
  //           color: #65748e;
  //           font-size: 10px;
  //           font-weight: 750;
  //           letter-spacing: .55px;
  //           text-transform: uppercase;
  //         }

  //         .vm-line-total {
  //           background: #f7f9fc;
  //         }

  //         .vm-line b {
  //           font-weight: 700;
  //           color: #1d2c49;
  //         }

  //         .vm-foot {
  //           display: flex;
  //           flex-wrap: wrap;
  //           justify-content: flex-end;
  //           align-items: center;
  //           gap: 10px;
  //           padding: 14px 22px;
  //           border-top: 1px solid #e5eaf1;
  //         }

  //         .vm-print {
  //           display: inline-flex;
  //           align-items: center;
  //           gap: 8px;
  //           margin-right: auto;
  //         }

  //         .vm-btn {
  //           min-height: 40px;
  //           padding: 0 18px;
  //           display: inline-flex;
  //           align-items: center;
  //           gap: 8px;
  //           border: 1px solid #dce3ed;
  //           border-radius: 9px;
  //           background: #fff;
  //           color: #52627e;
  //           font-size: 13px;
  //           font-weight: 650;
  //           cursor: pointer;
  //         }

  //         .vm-btn:hover {
  //           background: #f6f8fc;
  //           color: #2458db;
  //         }

  //         .vm-btn.primary {
  //           background: #2458db;
  //           border-color: #2458db;
  //           color: #fff;
  //         }

  //         .vm-btn.primary:hover {
  //           background: #1747c2;
  //         }

  //         @media (max-width: 700px) {
  //           .vm-meta {
  //             grid-template-columns: 1fr;
  //           }

  //           .vm-line {
  //             grid-template-columns: 1fr;
  //             gap: 8px;
  //           }

  //           .vm-print {
  //             width: 100%;
  //             margin-right: 0;
  //           }

  //           .vm-print .vm-btn {
  //             flex: 1;
  //             justify-content: center;
  //           }
  //         }
  //       `}</style>

  //       <div className="page-head">
  //         <h1>Billing</h1>
  //         <div className="page-head-tools">
  //           {/* <span className="chip">
  //             <Calendar size={16} />
  //             {formatDate(now)}
  //           </span> */}
  //           <span className="chip">
  //             <Clock size={16} />
  //             {formatTime(now)}
  //           </span>
  //         </div>
  //       </div>

  //       <div className="stack">
  //         <div className="table-card">
  //           <div className="report-head">
  //             <span>Available Stock</span>
  //           </div>
  //           <div className="table-scroll">
  //             <table className="data">
  //               <thead>
  //                 <tr>
  //                   <th style={{ width: 60 }}>S.No</th>
  //                   <th style={{ width: 140 }}>Product</th>
  //                   <th>Available</th>
  //                   <th className="chk" style={{ width: 48 }}>
  //                     <input
  //                       type="checkbox"
  //                       checked={allSelected}
  //                       onChange={(e) => toggleAll(e.target.checked)}
  //                       aria-label="Select all entries"
  //                       disabled={entries.length === 0}
  //                     />
  //                   </th>
  //                   <th style={{ whiteSpace: 'nowrap' }}>Bill Quantity</th>
  //                 </tr>
  //               </thead>
  //               <tbody>
  //                 {groups.map((group, i) => {
  //                   const groupSelected = group.lines.every((l) => l.selected)
  //                   const groupAny = group.lines.some((l) => l.selected)
  //                   return (
  //                     <tr key={group.productId} className={groupAny ? 'row-selected' : ''}>
  //                       <td>{i + 1}</td>
  //                       <td style={{ overflowWrap: 'anywhere', minWidth: 140 }}>{group.name}</td>
  //                       <td style={{ whiteSpace: 'nowrap' }}>
  //                         {group.lines
  //                           .map((l) => formatQtyWithUnit(l.available, l.unit))
  //                           .join(' / ')}
  //                       </td>
  //                       <td className="chk">
  //                         <input
  //                           type="checkbox"
  //                           checked={groupSelected}
  //                           onChange={(e) => toggleGroup(group, e.target.checked)}
  //                           aria-label="Select this product"
  //                         />
  //                       </td>
  //                       <td style={{ whiteSpace: 'nowrap' }}>
  //                         <div className="qty-stack">
  //                           {group.lines.map((en) => {
  //                             const bad = !qtyValid(en) || !qtyWithinStock(en)
  //                             return (
  //                               <div className="qty-item" key={en.key}>
  //                                 <label
  //                                   className={`qty-input ${
  //                                     !en.selected ? 'qty-locked' : en.touched ? '' : 'qty-idle'
  //                                   }`}
  //                                   style={
  //                                     en.selected && !isSkipped(en) && bad
  //                                       ? { borderColor: 'var(--red)' }
  //                                       : undefined
  //                                   }
  //                                   title={
  //                                     !en.selected
  //                                       ? 'Tick the product to edit the quantity'
  //                                       : en.touched
  //                                         ? undefined
  //                                         : `Not billed - edit this box to bill ${en.unit}`
  //                                   }
  //                                 >
  //                                   <input
  //                                     inputMode="decimal"
  //                                     value={en.quantity}
  //                                     onChange={(e) =>
  //                                       patchEdit(en.key, { quantity: e.target.value, touched: true })
  //                                     }
  //                                     aria-label={`Bill quantity (${en.unit})`}
  //                                     disabled={!en.selected}
  //                                   />
  //                                   <span>{en.unit}</span>
  //                                 </label>
  //                               </div>
  //                             )
  //                           })}
  //                         </div>
  //                       </td>
  //                     </tr>
  //                   )
  //                 })}
  //               </tbody>
  //             </table>
  //           </div>
  //           <TableState
  //             loading={loading && entries.length === 0}
  //             error={error}
  //             empty={!loading && !error && entries.length === 0}
  //             emptyText="No stock available. Add stock on the Entry page first."
  //             onRetry={reload}
  //           />
  //         </div>

  //         {billError && <div className="form-error">{billError}</div>}

  //         <div className="bill-bar">
  //           <span className="pill pill-amber">Selected Entries: {selected.length}</span>
  //           <span className="pill pill-green">Total Quantity: {formatQty(totalQuantity)}</span>

  //           <button
  //             type="button"
  //             className="btn btn-outline"
  //             onClick={exportCsv}
  //             disabled={entries.length === 0}
  //             title="Download the stock list as CSV"
  //           >
  //             <Download size={16} />
  //             Export CSV
  //           </button>

  //           <button
  //             type="button"
  //             className="btn btn-outline"
  //             onClick={openPrintMenu}
  //             disabled={selected.length === 0 && !lastBill && entries.length === 0}
  //             aria-label="Print"
  //             title={
  //               selected.length > 0
  //                 ? 'Print / share the selected entries'
  //                 : lastBill
  //                   ? `Print / share voucher ${lastVoucher}`
  //                   : 'Print / share all entries in the list'
  //             }
  //           >
  //             <Printer size={18} />
  //           </button>

  //           <div className="bill-note">
  //             Voucher ID is generated on Submit Billing
  //             {lastVoucher && <strong>Last: {lastVoucher}</strong>}
  //           </div>
  //           <button
  //             type="button"
  //             className="btn btn-success"
  //             disabled={submitting || selected.length === 0}
  //             onClick={handleSubmitBilling}
  //           >
  //             {submitting && <span className="spinner" />}
  //             Submit Billing
  //           </button>
  //         </div>
  //       </div>

  //       {printBill && (
  //         <PdfActionsModal title="Print voucher" build={buildPdf} onClose={() => setPrintBill(null)} />
  //       )}

  //       {createdBill && (
  //         <VoucherCreatedModal
  //           bill={createdBill}
  //           paper={paper}
  //           onClose={() => setCreatedBill(null)}
  //         />
  //       )}
  //     </>
  //   )
  // }













//  import { useEffect, useMemo, useState } from 'react'
// import { CheckCircle2, Clock, Download, Printer, X } from 'lucide-react'
// import PdfActionsModal from '../components/PdfActionsModal'
// import TableState from '../components/TableState'
// import useAsyncData from '../hooks/useAsyncData'
// import useToast from '../hooks/useToast'
// import useNow from '../hooks/useNow'
// import { getProducts } from '../services/productsService'
// import { getUnits } from '../services/unitsService'
// import { getStock } from '../services/stockService'
// import { createBilling } from '../services/vouchersService'
// import { getErrorMessage } from '../services/api'
// import { formatDate, formatQty, formatQtyWithUnit, formatTime, formatVoucher } from '../utils/format'
// import { buildVoucherPdf, getPaperSize } from '../utils/voucherPdf'
// import { downloadCsv, todayStamp } from '../utils/pdfActions'

// const load = async () => {
//   const [products, units, stock] = await Promise.all([getProducts(), getUnits(), getStock()])
//   return [products, units, stock, loadEntries(), loadBilled()]
// }

// const QTY_RE = /^\d+(\.\d{1,3})?$/ // up to 3 decimals, any unit

// /* ------------------------------------------------------------------ */
// /* Billing rows (one row per Products IN entry)                       */
// /* ------------------------------------------------------------------ */
// // The Products IN (Entry) page saves its list in this browser under this key.
// // Keep it the same as STORAGE_KEY in Entry.jsx.
// const ENTRY_STORAGE_KEY = 'entry-added-list-v2'
// // How much has already been billed from each entry row: { [lineKey]: quantity }
// const BILLED_STORAGE_KEY = 'billing-entry-billed-v1'

// const round3 = (n) => Math.round(Number(n) * 1000) / 1000
// const timeOf = (v) => new Date(v).getTime() || 0

// const readStorage = (key, fallback) => {
//   try {
//     return JSON.parse(localStorage.getItem(key)) ?? fallback
//   } catch {
//     return fallback
//   }
// }

// const loadEntries = () => {
//   const list = readStorage(ENTRY_STORAGE_KEY, [])
//   return Array.isArray(list) ? list.filter(Boolean) : []
// }

// const loadBilled = () => readStorage(BILLED_STORAGE_KEY, {})

// // Remember what was billed from each entry, so the SAME row goes down after reload.
// const saveBilled = (lines) => {
//   const billed = loadBilled()
//   lines.forEach((l) => {
//     if (l.fromEntry) billed[l.key] = round3((billed[l.key] ?? 0) + Number(l.quantity))
//   })
//   try {
//     localStorage.setItem(BILLED_STORAGE_KEY, JSON.stringify(billed))
//   } catch {
//     /* storage unavailable - stock is still correct, only the row split is not remembered */
//   }
// }

// // Same grouping rule as the Entry page: one "Add to List" click = one row (KGS / PCS).
// const groupKeyOf = (r) => r.batchId ?? `${r.productId}|${String(r.at ?? '').slice(0, 16)}`

// // Product's own unit order, same as the Entry page.
// const unitIdsOf = (p) => {
//   if (!p) return []
//   if (Array.isArray(p.unit_ids)) return p.unit_ids.map(Number)
//   if (Array.isArray(p.units)) return p.units.map((u) => Number(u?.id ?? u))
//   return p.unit_id != null ? [Number(p.unit_id)] : []
// }

// function buildBillingRows({ entries, billed, stock, products, units }) {
//   const unitName = Object.fromEntries(units.map((u) => [Number(u.id), u.unit_name]))
//   const productById = Object.fromEntries(products.map((p) => [Number(p.id), p]))

//   // Stock balance per product + unit (the server's figure is the limit).
//   const pool = new Map()
//   const stockName = {}
//   stock.forEach((s) => {
//     const productId = Number(s.product_id)
//     const unitId = Number(s.unit_id ?? productById[productId]?.unit_id)
//     const key = `${productId}:${unitId}`
//     const left = pool.get(key)?.left ?? 0
//     pool.set(key, { productId, unitId, left: left + Number(s.remaining_stock) })
//     stockName[productId] = s.product_name
//   })

//   // Entry rows, summed per unit inside one row only (as the Entry page does).
//   const groups = new Map()
//   entries.forEach((r) => {
//     const key = groupKeyOf(r)
//     const productId = Number(r.productId)
//     const g = groups.get(key) ?? { key, productId, productName: r.productName, at: r.at, units: new Map() }
//     const unitId = Number(r.unitId ?? units.find((u) => u.unit_name === r.unit)?.id)
//     g.units.set(unitId, round3((g.units.get(unitId) ?? 0) + Number(r.quantity)))
//     groups.set(key, g)
//   })

//   const rows = []
//   const addRow = (key, productId, savedName, createdAt, quantities, fromEntry) => {
//     const product = productById[productId]
//     if (product?.is_active === false || quantities.length === 0) return
//     const name = product?.product_name ?? savedName ?? stockName[productId] ?? `#${productId}`
//     const order = unitIdsOf(product)
//     const rank = (id) => (order.includes(id) ? order.indexOf(id) : 999)
//     rows.push({
//       key,
//       name,
//       createdAt,
//       lines: quantities
//         .sort(([a], [b]) => rank(a) - rank(b))
//         .map(([unitId, available]) => ({
//           key: `${key}:${unitId}`,
//           fromEntry,
//           productId,
//           unitId,
//           name,
//           unit: unitName[unitId] ?? '',
//           available,
//         })),
//     })
//   }

//   // Newest first. Each row shows its own quantity minus what was billed from it.
//   // If the stock is lower still (billed earlier / on another computer), the oldest rows drop first.
//   ;[...groups.values()]
//     .sort((a, b) => timeOf(b.at) - timeOf(a.at))
//     .forEach((g) => {
//       const quantities = []
//       g.units.forEach((quantity, unitId) => {
//         const balance = pool.get(`${g.productId}:${unitId}`)
//         const own = quantity - (billed[`${g.key}:${unitId}`] ?? 0)
//         const available = round3(Math.max(0, Math.min(own, balance?.left ?? 0)))
//         if (available > 0) {
//           balance.left = round3(balance.left - available)
//           quantities.push([unitId, available])
//         }
//       })
//       addRow(g.key, g.productId, g.productName, g.at, quantities, true)
//     })

//   // Stock with no saved entry in this browser is still shown (date "-"), so nothing is hidden.
//   const other = new Map()
//   pool.forEach(({ productId, unitId, left }) => {
//     if (round3(left) <= 0) return
//     if (!other.has(productId)) other.set(productId, [])
//     other.get(productId).push([unitId, round3(left)])
//   })
//   other.forEach((quantities, productId) =>
//     addRow(`other:${productId}`, productId, null, null, quantities, false),
//   )

//   return rows
// }

// // 01-12-2026, 10:48 AM  (same as the Entry page)
// const formatDateTime = (value) =>
//   value ? `${formatDate(new Date(value))}, ${formatTime(new Date(value))}` : '-'

// /* ------------------------------------------------------------------ */
// /* Popup shown right after "Submit Billing" succeeds.                  */
// /* Shows the created voucher number + a Print button (same print      */
// /* popup as the Reports voucher card: Print / Download / Share).       */
// /* bill: { voucherNumber, date, items: [{ name, quantity, unit }] }    */
// /* ------------------------------------------------------------------ */
// function VoucherCreatedModal({ bill, paper, onClose }) {
//   const [printOpen, setPrintOpen] = useState(false)

//   // While the print popup is open it handles Esc / outside clicks itself.
//   useEffect(() => {
//     const onKey = (e) => {
//       if (e.key === 'Escape' && !printOpen) onClose()
//     }
//     window.addEventListener('keydown', onKey)
//     return () => window.removeEventListener('keydown', onKey)
//   }, [onClose, printOpen])

//   // Called once when the print popup opens.
//   const buildPdf = () =>
//     buildVoucherPdf({
//       voucherNumber: bill.voucherNumber,
//       date: bill.date,
//       items: bill.items,
//       paper,
//     })

//   return (
//     <div
//       className="vm-backdrop"
//       onMouseDown={(e) => {
//         if (e.target === e.currentTarget && !printOpen) onClose()
//       }}
//     >
//       <div className="vm-card" role="dialog" aria-modal="true" aria-label="Voucher created">
//         <div className="vm-head">
//           <div className="vm-title">
//             <div className="vm-icon vm-icon-success">
//               <CheckCircle2 size={22} />
//             </div>
//             <div>
//               <h3>Voucher {formatVoucher(bill.voucherNumber)} Created</h3>
//               <p>Billing submitted successfully</p>
//             </div>
//           </div>

//           <button type="button" className="vm-close" onClick={onClose} aria-label="Close">
//             <X size={18} />
//           </button>
//         </div>

//         <div className="vm-body">
//           <div className="vm-meta">
//             <div>
//               <span className="vm-label">Voucher ID</span>
//               <div className="vm-value">{formatVoucher(bill.voucherNumber)}</div>
//             </div>
//             <div>
//               <span className="vm-label">Date</span>
//               <div className="vm-value">{formatDate(bill.date)}</div>
//             </div>
//           </div>

//           <div className="vm-lines">
//             <div className="vm-line vm-line-head">
//               <span>Product</span>
//               <span style={{ textAlign: 'right' }}>Billed Quantity</span>
//             </div>

//             {bill.items.map((it, i) => (
//               <div className="vm-line" key={`${it.name}-${it.unit}-${i}`}>
//                 <b>{it.name}</b>
//                 <span style={{ textAlign: 'right', fontWeight: 700 }}>
//                   {formatQtyWithUnit(it.quantity, it.unit)}
//                 </span>
//               </div>
//             ))}

//             <div className="vm-line vm-line-total">
//               <b>Total Items</b>
//               <span style={{ textAlign: 'right', fontWeight: 750 }}>{bill.items.length}</span>
//             </div>
//           </div>
//         </div>

//         <div className="vm-foot">
//           <div className="vm-print">
//             <button
//               type="button"
//               className="vm-btn"
//               onClick={() => setPrintOpen(true)}
//               aria-label="Print voucher"
//               title="Print / download / share voucher"
//             >
//               <Printer size={17} />
//               Print
//             </button>
//           </div>

//           <button type="button" className="vm-btn primary" onClick={onClose}>
//             Close
//           </button>
//         </div>
//       </div>

//       {printOpen && (
//         <PdfActionsModal
//           title={`Print voucher ${formatVoucher(bill.voucherNumber)}`}
//           build={buildPdf}
//           onClose={() => setPrintOpen(false)}
//         />
//       )}
//     </div>
//   )
// }

// /*
//  * BILLING page.
//  *  - One table row per Products IN entry (newest first), same as the Entry page.
//  *    Entries of the same product are NOT added together.
//  *  - An entry with two units (e.g. KGS / PCS) stays in one row, with one Bill Quantity box per unit.
//  *  - Tick a row to bill it in full. Edit a box to bill less; set it to 0 / blank to skip that unit.
//  *  - Every billed entry is its own line on the voucher.
//  *  - Row quantities are worked out in buildBillingRows() above.
//  *  - Print makes the voucher PDF (A4 / A5). Export CSV downloads the list.
//  * Stock is added on the separate Entry page.
//  */
// export default function Billing() {
//   const toast = useToast()
//   const now = useNow()

//   const { data, loading, error, reload } = useAsyncData(load)
//   const [products, units, stock, stockEntries, billed] = data ?? [[], [], [], [], {}]

//   // One row per Products IN entry that still has quantity left to bill.
//   const rows = useMemo(
//     () => buildBillingRows({ entries: stockEntries, billed, stock, products, units }),
//     [stockEntries, billed, stock, products, units],
//   )

//   // Per-box edits: { [lineKey]: { quantity?, selected? } }
//   const [edits, setEdits] = useState({})
//   const patchEdit = (key, patch) =>
//     setEdits((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }))

//   // Rows with the current ticks and typed quantities merged in.
//   const tableRows = rows.map((row) => ({
//     ...row,
//     lines: row.lines.map((l) => {
//       const e = edits[l.key] ?? {}
//       // Every box always shows its value (default = full available quantity of this entry).
//       return { ...l, quantity: e.quantity ?? String(l.available), selected: Boolean(e.selected) }
//     }),
//   }))
//   const entries = tableRows.flatMap((r) => r.lines) // every unit of every row

//   const [submitting, setSubmitting] = useState(false)
//   const [lastVoucher, setLastVoucher] = useState('')
//   const [lastBill, setLastBill] = useState(null) // last submitted voucher, used by Print
//   const [billError, setBillError] = useState('')
//   const [paper] = useState(getPaperSize) // paper size is no longer chosen on this page
//   const [printBill, setPrintBill] = useState(null) // bill waiting in the print popup
//   const [createdBill, setCreatedBill] = useState(null) // popup shown after Submit Billing

//   const qtyValid = (e) => {
//     const q = String(e.quantity).trim()
//     return QTY_RE.test(q) && Number(q) > 0
//   }
//   const qtyWithinStock = (e) => Number(e.quantity) <= e.available
//   // Blank or 0 in a box = that unit is not billed and stays in stock.
//   const isSkipped = (e) => {
//     const q = String(e.quantity).trim()
//     return q === '' || (QTY_RE.test(q) && Number(q) === 0)
//   }
//   const ticked = entries.filter((e) => e.selected) // units of ticked rows
//   const selected = ticked.filter((e) => !isSkipped(e)) // units that will really be billed
//   const selectedRows = tableRows.filter((r) => r.lines.some((l) => l.selected && !isSkipped(l)))
//   const totalQuantity = selected.reduce((sum, e) => sum + (qtyValid(e) ? Number(e.quantity) : 0), 0)
//   const allSelected = entries.length > 0 && ticked.length === entries.length

//   // Tick / untick the given boxes. Both directions put the quantity back to the full amount.
//   const setTicked = (lines, checked) =>
//     setEdits((prev) => {
//       const next = { ...prev }
//       lines.forEach((l) => {
//         next[l.key] = { selected: checked, quantity: undefined }
//       })
//       return next
//     })

//   const validateSelected = () => {
//     if (selected.length === 0) {
//       toast.error('Tick an entry and enter a quantity for at least one unit.')
//       return false
//     }
//     const invalid = selected.find((e) => !qtyValid(e))
//     if (invalid) {
//       toast.error(`${invalid.name}: enter a quantity greater than 0 (up to 3 decimals).`)
//       return false
//     }
//     const over = selected.find((e) => !qtyWithinStock(e))
//     if (over) {
//       toast.error(`${over.name}: you can bill at most ${formatQtyWithUnit(over.available, over.unit)}.`)
//       return false
//     }
//     return true
//   }

//   const handleSubmitBilling = async () => {
//     if (submitting || !validateSelected()) return
//     const billedKeys = ticked.map((e) => e.key) // reset every unit of the ticked rows
//     const billedItems = selected.map((e) => ({
//       name: e.name,
//       quantity: Number(e.quantity),
//       unit: e.unit,
//     }))

//     setSubmitting(true)
//     setBillError('')
//     try {
//       const voucher = await createBilling(
//         // One item per entry line: same product entries are sent separately.
//         selected.map((e) => ({
//           product_id: e.productId,
//           unit_id: e.unitId,
//           quantity: Number(e.quantity),
//         })),
//       )
//       const label = formatVoucher(voucher.voucher_number)
//       const bill = {
//         voucherNumber: voucher.voucher_number,
//         date: voucher.voucher_date ?? new Date(),
//         items: billedItems,
//       }
//       saveBilled(selected) // deduct from these exact entry rows
//       setLastVoucher(label)
//       setLastBill(bill)
//       setCreatedBill(bill) // open the "voucher created" popup with the Print button
//       // Reset the billed rows; whatever is left in stock shows again, unticked.
//       setEdits((prev) => {
//         const next = { ...prev }
//         billedKeys.forEach((key) => delete next[key])
//         return next
//       })
//       toast.success(`Billing submitted. Voucher ${label} created.`)
//       reload()
//     } catch (err) {
//       const message = getErrorMessage(err)
//       setBillError(message)
//       toast.error(message)
//     } finally {
//       setSubmitting(false)
//     }
//   }

//   const toPrintItems = (list) =>
//     list.map((e) => ({ name: e.name, quantity: Number(e.quantity), unit: e.unit }))

//   // Which bill to print: ticked entries -> last submitted voucher -> every entry in the list.
//   // Entries printed before billing are a draft: they have no voucher ID yet.
//   const resolveBill = () => {
//     if (selected.length > 0) {
//       if (!validateSelected()) return null
//       return { voucherNumber: null, date: new Date(), items: toPrintItems(selected) }
//     }
//     if (lastBill) return lastBill
//     if (entries.length > 0) {
//       if (entries.some((e) => !qtyValid(e) || !qtyWithinStock(e))) {
//         toast.error('Check the bill quantities before printing.')
//         return null
//       }
//       return { voucherNumber: null, date: new Date(), items: toPrintItems(entries) }
//     }
//     return null
//   }

//   // The printer icon opens a small menu: Print / Download / Share.
//   const openPrintMenu = () => {
//     const bill = resolveBill()
//     if (bill) setPrintBill(bill)
//   }

//   // Export the Available Stock list (with the bill quantities and ticks) as CSV.
//   const exportCsv = () => {
//     if (entries.length === 0) {
//       toast.error('There is nothing to export.')
//       return
//     }

//     downloadCsv(`mothys-billing-${todayStamp()}.csv`, [
//       ['S.No', 'Product', 'Date & Time', 'Unit', 'Available Quantity', 'Bill Quantity', 'Selected'],
//       ...tableRows.flatMap((row, i) =>
//         row.lines.map((en) => [
//           i + 1,
//           en.name,
//           formatDateTime(row.createdAt),
//           en.unit,
//           en.available,
//           en.quantity,
//           en.selected ? 'Yes' : 'No',
//         ]),
//       ),
//     ])
//   }

//   // Called once when the print popup opens (Print / Download / Share live in PdfActionsModal).
//   const buildPdf = () => buildVoucherPdf({ ...printBill, paper })

//   return (
//     <>
//       <style>{`
//         .qty-input.qty-locked {
//           opacity: .55;
//           background: #f1f5f9;
//         }

//         .qty-input.qty-locked input {
//           cursor: not-allowed;
//         }

//         .qty-stack {
//           display: flex;
//           flex-direction: row;
//           flex-wrap: nowrap;
//           align-items: center;
//           gap: 10px;
//           padding: 2px 0;
//         }

//         .qty-item {
//           display: flex;
//           align-items: center;
//           gap: 4px;
//           flex: 0 0 auto;
//         }

//         .qty-stack .qty-input {
//           flex: 0 0 auto;
//           width: 104px;
//           min-width: 0;
//           height: 34px;
//           padding: 0 8px;
//           font-size: 13px;
//         }

//         .qty-stack .qty-input input {
//           width: 100%;
//           min-width: 0;
//           font-size: 13px;
//         }

//         .qty-stack .qty-input span {
//           font-size: 12px;
//           white-space: nowrap;
//         }

//         /* ---------- Voucher created popup (same look as the Reports voucher card) ---------- */
//         .vm-backdrop {
//           position: fixed;
//           inset: 0;
//           z-index: 1000;
//           display: grid;
//           place-items: center;
//           padding: 16px;
//           background: rgba(15, 23, 42, .45);
//           animation: vmFade .15s ease;
//         }

//         @keyframes vmFade {
//           from { opacity: 0; }
//           to { opacity: 1; }
//         }

//         .vm-card {
//           width: 100%;
//           max-width: 560px;
//           max-height: 90vh;
//           display: flex;
//           flex-direction: column;
//           background: #fff;
//           border-radius: 16px;
//           overflow: hidden;
//           box-shadow: 0 20px 50px rgba(15, 23, 42, .25);
//         }

//         .vm-head {
//           display: flex;
//           align-items: center;
//           justify-content: space-between;
//           gap: 12px;
//           padding: 18px 22px;
//           border-bottom: 1px solid #e5eaf1;
//         }

//         .vm-title {
//           display: flex;
//           align-items: center;
//           gap: 12px;
//           min-width: 0;
//         }

//         .vm-icon {
//           flex: 0 0 42px;
//           width: 42px;
//           height: 42px;
//           display: grid;
//           place-items: center;
//           border-radius: 11px;
//           background: #edf2ff;
//           color: #2861e9;
//         }

//         .vm-icon-success {
//           background: #e7f7ee;
//           color: #0caa58;
//         }

//         .vm-title h3 {
//           margin: 0;
//           font-size: 16px;
//           font-weight: 750;
//           color: #1b2947;
//         }

//         .vm-title p {
//           margin: 4px 0 0;
//           font-size: 12px;
//           color: #71809a;
//         }

//         .vm-close {
//           width: 34px;
//           height: 34px;
//           display: grid;
//           place-items: center;
//           border: 0;
//           border-radius: 9px;
//           background: #f1f5fa;
//           color: #52627e;
//           cursor: pointer;
//         }

//         .vm-close:hover {
//           background: #e5edfa;
//           color: #2458db;
//         }

//         .vm-body {
//           padding: 20px 22px;
//           overflow-y: auto;
//         }

//         .vm-label {
//           display: block;
//           margin-bottom: 8px;
//           font-size: 12px;
//           font-weight: 700;
//           color: #52627e;
//         }

//         .vm-meta {
//           display: grid;
//           grid-template-columns: 1fr 1fr;
//           gap: 16px;
//           margin-bottom: 20px;
//         }

//         .vm-value {
//           font-size: 14px;
//           font-weight: 700;
//           color: #1b2947;
//         }

//         .vm-lines {
//           border: 1px solid #e5eaf1;
//           border-radius: 12px;
//           overflow: hidden;
//         }

//         .vm-line {
//           display: grid;
//           grid-template-columns: 1fr 150px;
//           align-items: center;
//           gap: 12px;
//           padding: 12px 16px;
//           border-top: 1px solid #edf0f5;
//           font-size: 13px;
//           color: #293955;
//         }

//         .vm-line:first-child {
//           border-top: 0;
//         }

//         .vm-line-head {
//           background: #f7f9fc;
//           color: #65748e;
//           font-size: 10px;
//           font-weight: 750;
//           letter-spacing: .55px;
//           text-transform: uppercase;
//         }

//         .vm-line-total {
//           background: #f7f9fc;
//         }

//         .vm-line b {
//           font-weight: 700;
//           color: #1d2c49;
//         }

//         .vm-foot {
//           display: flex;
//           flex-wrap: wrap;
//           justify-content: flex-end;
//           align-items: center;
//           gap: 10px;
//           padding: 14px 22px;
//           border-top: 1px solid #e5eaf1;
//         }

//         .vm-print {
//           display: inline-flex;
//           align-items: center;
//           gap: 8px;
//           margin-right: auto;
//         }

//         .vm-btn {
//           min-height: 40px;
//           padding: 0 18px;
//           display: inline-flex;
//           align-items: center;
//           gap: 8px;
//           border: 1px solid #dce3ed;
//           border-radius: 9px;
//           background: #fff;
//           color: #52627e;
//           font-size: 13px;
//           font-weight: 650;
//           cursor: pointer;
//         }

//         .vm-btn:hover {
//           background: #f6f8fc;
//           color: #2458db;
//         }

//         .vm-btn.primary {
//           background: #2458db;
//           border-color: #2458db;
//           color: #fff;
//         }

//         .vm-btn.primary:hover {
//           background: #1747c2;
//         }

//         @media (max-width: 700px) {
//           .vm-meta {
//             grid-template-columns: 1fr;
//           }

//           .vm-line {
//             grid-template-columns: 1fr;
//             gap: 8px;
//           }

//           .vm-print {
//             width: 100%;
//             margin-right: 0;
//           }

//           .vm-print .vm-btn {
//             flex: 1;
//             justify-content: center;
//           }
//         }
//       `}</style>

//       <div className="page-head">
//         <h1>Billing</h1>
//         <div className="page-head-tools">
//           {/* <span className="chip">
//             <Calendar size={16} />
//             {formatDate(now)}
//           </span> */}
//           <span className="chip">
//             <Clock size={16} />
//             {formatTime(now)}
//           </span>
//         </div>
//       </div>

//       <div className="stack">
//         <div className="table-card">
//           <div className="report-head">
//             <span>Available Stock</span>
//           </div>
//           <div className="table-scroll">
//             <table className="data">
//               <thead>
//                 <tr>
//                   <th style={{ width: 60 }}>S.No</th>
//                   <th style={{ width: 140 }}>Product</th>
//                   <th>Available</th>
//                   <th className="chk" style={{ width: 48 }}>
//                     <input
//                       type="checkbox"
//                       checked={allSelected}
//                       onChange={(e) => setTicked(entries, e.target.checked)}
//                       aria-label="Select all entries"
//                       disabled={entries.length === 0}
//                     />
//                   </th>
//                   <th style={{ whiteSpace: 'nowrap' }}>Bill Quantity</th>
//                 </tr>
//               </thead>
//               <tbody>
//                 {tableRows.map((row, i) => {
//                   const rowSelected = row.lines.every((l) => l.selected)
//                   const rowAny = row.lines.some((l) => l.selected)
//                   return (
//                     <tr key={row.key} className={rowAny ? 'row-selected' : ''}>
//                       <td>{i + 1}</td>
//                       <td style={{ overflowWrap: 'anywhere', minWidth: 140 }}>{row.name}</td>
//                       <td style={{ whiteSpace: 'nowrap' }}>
//                         {row.lines
//                           .map((l) => formatQtyWithUnit(l.available, l.unit))
//                           .join(' / ')}
//                       </td>
//                       <td className="chk">
//                         <input
//                           type="checkbox"
//                           checked={rowSelected}
//                           onChange={(e) => setTicked(row.lines, e.target.checked)}
//                           aria-label={`Select ${row.name} entry ${i + 1}`}
//                         />
//                       </td>
//                       <td style={{ whiteSpace: 'nowrap' }}>
//                         <div className="qty-stack">
//                           {row.lines.map((en) => {
//                             const bad = !qtyValid(en) || !qtyWithinStock(en)
//                             return (
//                               <div className="qty-item" key={en.key}>
//                                 <label
//                                   className={`qty-input ${en.selected ? '' : 'qty-locked'}`}
//                                   style={
//                                     en.selected && !isSkipped(en) && bad
//                                       ? { borderColor: 'var(--red)' }
//                                       : undefined
//                                   }
//                                   title={en.selected ? undefined : 'Tick the entry to edit the quantity'}
//                                 >
//                                   <input
//                                     inputMode="decimal"
//                                     value={en.quantity}
//                                     onChange={(e) => patchEdit(en.key, { quantity: e.target.value })}
//                                     aria-label={`Bill quantity (${en.unit})`}
//                                     disabled={!en.selected}
//                                   />
//                                   <span>{en.unit}</span>
//                                 </label>
//                               </div>
//                             )
//                           })}
//                         </div>
//                       </td>
//                     </tr>
//                   )
//                 })}
//               </tbody>
//             </table>
//           </div>
//           <TableState
//             loading={loading && entries.length === 0}
//             error={error}
//             empty={!loading && !error && entries.length === 0}
//             emptyText="No stock available. Add stock on the Entry page first."
//             onRetry={reload}
//           />
//         </div>

//         {billError && <div className="form-error">{billError}</div>}

//         <div className="bill-bar">
//           <span className="pill pill-amber">Selected Entries: {selectedRows.length}</span>
//           <span className="pill pill-green">Total Quantity: {formatQty(totalQuantity)}</span>

//           <button
//             type="button"
//             className="btn btn-outline"
//             onClick={exportCsv}
//             disabled={entries.length === 0}
//             title="Download the stock list as CSV"
//           >
//             <Download size={16} />
//             Export CSV
//           </button>

//           <button
//             type="button"
//             className="btn btn-outline"
//             onClick={openPrintMenu}
//             disabled={selected.length === 0 && !lastBill && entries.length === 0}
//             aria-label="Print"
//             title={
//               selected.length > 0
//                 ? 'Print / share the selected entries'
//                 : lastBill
//                   ? `Print / share voucher ${lastVoucher}`
//                   : 'Print / share all entries in the list'
//             }
//           >
//             <Printer size={18} />
//           </button>

//           <div className="bill-note">
//             Voucher ID is generated on Submit Billing
//             {lastVoucher && <strong>Last: {lastVoucher}</strong>}
//           </div>
//           <button
//             type="button"
//             className="btn btn-success"
//             disabled={submitting || selected.length === 0}
//             onClick={handleSubmitBilling}
//           >
//             {submitting && <span className="spinner" />}
//             Submit Billing
//           </button>
//         </div>
//       </div>

//       {printBill && (
//         <PdfActionsModal title="Print voucher" build={buildPdf} onClose={() => setPrintBill(null)} />
//       )}

//       {createdBill && (
//         <VoucherCreatedModal
//           bill={createdBill}
//           paper={paper}
//           onClose={() => setCreatedBill(null)}
//         />
//       )}
//     </>
//   )
// }




import { Fragment, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Clock,
  Download,
  Printer,
  Search,
  Square,
  X,
} from 'lucide-react'
import PdfActionsModal from '../components/PdfActionsModal'
import TableState from '../components/TableState'
import useAsyncData from '../hooks/useAsyncData'
import useToast from '../hooks/useToast'
import useNow from '../hooks/useNow'
import { getProducts } from '../services/productsService'
import { getUnits } from '../services/unitsService'
import { getStock } from '../services/stockService'
import { createBilling } from '../services/vouchersService'
import { getErrorMessage } from '../services/api'
import {
  formatDate,
  formatQty,
  formatQtyWithUnit,
  formatTime,
  formatVoucher,
} from '../utils/format'
import { buildVoucherPdf, getPaperSize } from '../utils/voucherPdf'
import { downloadCsv, todayStamp } from '../utils/pdfActions'

const load = async () => {
  const [products, units, stock] = await Promise.all([getProducts(), getUnits(), getStock()])
  return [products, units, stock, loadEntries(), loadBilled()]
}

const QTY_RE = /^\d+(\.\d{1,3})?$/ // up to 3 decimals, any unit

/* ------------------------------------------------------------------ */
/* Billing rows (one row per Products IN entry)                       */
/* ------------------------------------------------------------------ */
// The Products IN (Entry) page saves its list in this browser under this key.
// Keep it the same as STORAGE_KEY in Entry.jsx.
const ENTRY_STORAGE_KEY = 'entry-added-list-v2'
// How much has already been billed from each entry row: { [lineKey]: quantity }
const BILLED_STORAGE_KEY = 'billing-entry-billed-v1'

const round3 = (n) => Math.round(Number(n) * 1000) / 1000
const timeOf = (v) => new Date(v).getTime() || 0

const readStorage = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

const loadEntries = () => {
  const list = readStorage(ENTRY_STORAGE_KEY, [])
  return Array.isArray(list) ? list.filter(Boolean) : []
}

const loadBilled = () => readStorage(BILLED_STORAGE_KEY, {})

// Remember what was billed from each entry, so the SAME row goes down after reload.
const saveBilled = (lines) => {
  const billed = loadBilled()
  lines.forEach((l) => {
    if (!l.fromEntry) return
    // Based on what the row showed, so stock given back by a deleted/edited voucher is counted.
    billed[l.key] =
      l.entryQty != null
        ? round3(l.entryQty - l.available + Number(l.quantity))
        : round3((billed[l.key] ?? 0) + Number(l.quantity))
  })
  try {
    localStorage.setItem(BILLED_STORAGE_KEY, JSON.stringify(billed))
  } catch {
    /* storage unavailable - stock is still correct, only the row split is not remembered */
  }
}

// Same grouping rule as the Entry page: one "Add to List" click = one row (KGS / PCS).
const groupKeyOf = (r) => r.batchId ?? `${r.productId}|${String(r.at ?? '').slice(0, 16)}`

// Product's own unit order, same as the Entry page.
const unitIdsOf = (p) => {
  if (!p) return []
  if (Array.isArray(p.unit_ids)) return p.unit_ids.map(Number)
  if (Array.isArray(p.units)) return p.units.map((u) => Number(u?.id ?? u))
  return p.unit_id != null ? [Number(p.unit_id)] : []
}

function buildBillingRows({ entries, billed, stock, products, units }) {
  const unitName = Object.fromEntries(units.map((u) => [Number(u.id), u.unit_name]))
  const productById = Object.fromEntries(products.map((p) => [Number(p.id), p]))

  // Stock balance per product + unit (the server's figure is the limit).
  const pool = new Map()
  const stockName = {}
  // Latest Products In date per product, from the server (works on every browser).
  const lastEntryAt = {}
  stock.forEach((s) => {
    const productId = Number(s.product_id)
    const unitId = Number(s.unit_id ?? productById[productId]?.unit_id)
    const key = `${productId}:${unitId}`
    const left = pool.get(key)?.left ?? 0
    pool.set(key, { productId, unitId, left: left + Number(s.remaining_stock) })
    stockName[productId] = s.product_name
    if (s.last_entry_at && timeOf(s.last_entry_at) > timeOf(lastEntryAt[productId])) {
      lastEntryAt[productId] = s.last_entry_at
    }
  })

  // Entry rows, summed per unit inside one row only (as the Entry page does).
  const groups = new Map()
  entries.forEach((r) => {
    const key = groupKeyOf(r)
    const productId = Number(r.productId)
    const g = groups.get(key) ?? {
      key,
      productId,
      productName: r.productName,
      at: r.at,
      units: new Map(),
    }
    const unitId = Number(r.unitId ?? units.find((u) => u.unit_name === r.unit)?.id)
    g.units.set(unitId, round3((g.units.get(unitId) ?? 0) + Number(r.quantity)))
    groups.set(key, g)
  })

  const rows = []
  const addRow = (key, productId, savedName, createdAt, quantities, fromEntry) => {
    const product = productById[productId]
    if (product?.is_active === false || quantities.length === 0) return
    const name = product?.product_name ?? savedName ?? stockName[productId] ?? `#${productId}`
    const order = unitIdsOf(product)
    const rank = (id) => (order.includes(id) ? order.indexOf(id) : 999)
    rows.push({
      key,
      name,
      createdAt,
      lines: quantities
        .sort(([a], [b]) => rank(a) - rank(b))
        .map(([unitId, available, entryQty]) => ({
          key: `${key}:${unitId}`,
          fromEntry,
          productId,
          unitId,
          name,
          unit: unitName[unitId] ?? '',
          available,
          entryQty,
        })),
    })
  }

  // Newest first. Each row shows its own quantity minus what was billed from it.
  // If the stock is lower still (billed earlier / on another computer), the oldest rows drop first.
  const sortedGroups = [...groups.values()].sort((a, b) => timeOf(b.at) - timeOf(a.at))
  const shown = new Map() // `${groupKey}:${unitId}` -> quantity shown on that entry row
  sortedGroups.forEach((g) => {
    g.units.forEach((quantity, unitId) => {
      const balance = pool.get(`${g.productId}:${unitId}`)
      const own = quantity - (billed[`${g.key}:${unitId}`] ?? 0)
      const available = round3(Math.max(0, Math.min(own, balance?.left ?? 0)))
      if (available > 0) balance.left = round3(balance.left - available)
      shown.set(`${g.key}:${unitId}`, available)
    })
  })

  // Stock that came back because a voucher was deleted or edited goes back
  // to the entry rows it was billed from (newest first), up to each entry's quantity.
  sortedGroups.forEach((g) => {
    g.units.forEach((quantity, unitId) => {
      const balance = pool.get(`${g.productId}:${unitId}`)
      const lineKey = `${g.key}:${unitId}`
      const current = shown.get(lineKey)
      const giveBack = round3(Math.max(0, Math.min(quantity - current, balance?.left ?? 0)))
      if (giveBack > 0) {
        balance.left = round3(balance.left - giveBack)
        shown.set(lineKey, round3(current + giveBack))
      }
    })
  })

  sortedGroups.forEach((g) => {
    const quantities = []
    g.units.forEach((quantity, unitId) => {
      const available = shown.get(`${g.key}:${unitId}`)
      if (available > 0) quantities.push([unitId, available, quantity])
    })
    addRow(g.key, g.productId, g.productName, g.at, quantities, true)
  })

  // Stock with no saved entry in this browser is still shown (date "-"), so nothing is hidden.
  const other = new Map()
  pool.forEach(({ productId, unitId, left }) => {
    if (round3(left) <= 0) return
    if (!other.has(productId)) other.set(productId, [])
    other.get(productId).push([unitId, round3(left)])
  })
  other.forEach((quantities, productId) =>
    addRow(`other:${productId}`, productId, null, lastEntryAt[productId] ?? null, quantities, false),
  )

  return rows
}

// 01-12-2026, 10:48 AM  (same as the Entry page)
const formatDateTime = (value) =>
  value ? `${formatDate(new Date(value))}, ${formatTime(new Date(value))}` : '-'

/* One table row per product. Inside it, every entry that is still left to bill,
 * from today and previous days: newest on top, oldest at the bottom.
 * Stock without a saved entry date comes last. */
function groupByProduct(rows) {
  const groups = new Map()
  rows.forEach((row) => {
    const { productId } = row.lines[0]
    if (!groups.has(productId)) groups.set(productId, { productId, name: row.name, rows: [] })
    groups.get(productId).rows.push(row)
  })
  return [...groups.values()].map((g) => ({
    ...g,
    rows: g.rows.sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt)),
  }))
}

// Checkbox that shows a dash when only some of its lines are ticked.
function TriCheckbox({ lines, onChange, label }) {
  const count = lines.filter((l) => l.selected).length
  const all = lines.length > 0 && count === lines.length
  return (
    <input
      type="checkbox"
      ref={(el) => {
        if (el) el.indeterminate = count > 0 && !all
      }}
      checked={all}
      onChange={(e) => onChange(e.target.checked)}
      aria-label={label}
      disabled={lines.length === 0}
    />
  )
}

/* ------------------------------------------------------------------ */
/* Popup shown right after "Submit Billing" succeeds.                  */
/* Shows the created voucher number + a Print button (same print      */
/* popup as the Reports voucher card: Print / Download / Share).       */
/* bill: { voucherNumber, date, items: [{ name, quantity, unit }] }    */
/* ------------------------------------------------------------------ */
function VoucherCreatedModal({ bill, paper, onClose }) {
  const [printOpen, setPrintOpen] = useState(false)

  // While the print popup is open it handles Esc / outside clicks itself.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !printOpen) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, printOpen])

  // Called once when the print popup opens.
  const buildPdf = () =>
    buildVoucherPdf({
      voucherNumber: bill.voucherNumber,
      date: bill.date,
      items: bill.items,
      paper,
    })

  return (
    <div
      className="vm-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !printOpen) onClose()
      }}
    >
      <div className="vm-card" role="dialog" aria-modal="true" aria-label="Voucher created">
        <div className="vm-head">
          <div className="vm-title">
            <div className="vm-icon vm-icon-success">
              <CheckCircle2 size={22} />
            </div>
            <div>
              <h3>Voucher {formatVoucher(bill.voucherNumber)} Created</h3>
              <p>Billing submitted successfully</p>
            </div>
          </div>

          <button type="button" className="vm-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="vm-body">
          <div className="vm-meta">
            <div>
              <span className="vm-label">Voucher ID</span>
              <div className="vm-value">{formatVoucher(bill.voucherNumber)}</div>
            </div>
            <div>
              <span className="vm-label">Date</span>
              <div className="vm-value">{formatDate(bill.date)}</div>
            </div>
          </div>

          <div className="vm-lines">
            <div className="vm-line vm-line-head">
              <span>Product</span>
              <span style={{ textAlign: 'right' }}>Billed Quantity</span>
            </div>

            {bill.items.map((it, i) => (
              <div className="vm-line" key={`${it.name}-${it.unit}-${i}`}>
                <b>{it.name}</b>
                <span style={{ textAlign: 'right', fontWeight: 700 }}>
                  {formatQtyWithUnit(it.quantity, it.unit)}
                </span>
              </div>
            ))}

            <div className="vm-line vm-line-total">
              <b>Total Items</b>
              <span style={{ textAlign: 'right', fontWeight: 750 }}>{bill.items.length}</span>
            </div>
          </div>
        </div>

        <div className="vm-foot">
          <div className="vm-print">
            <button
              type="button"
              className="vm-btn"
              onClick={() => setPrintOpen(true)}
              aria-label="Print voucher"
              title="Print / download / share voucher"
            >
              <Printer size={17} />
              Print
            </button>
          </div>

          <button type="button" className="vm-btn primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>

      {printOpen && (
        <PdfActionsModal
          title={`Print voucher ${formatVoucher(bill.voucherNumber)}`}
          build={buildPdf}
          onClose={() => setPrintOpen(false)}
        />
      )}
    </div>
  )
}

/*
 * BILLING page.
 *  - The list shows one row per product. Click it to open that product alone, with its entries
 *    (previous days included), newest first. "Back" returns to the product list.
 *    Quantities of different entries are not added together. Each entry is still billed separately.
 *  - Ticks and typed quantities are kept while moving between products.
 *    Everything chosen is listed under "Chosen Entries" at the bottom.
 *  - Search filters the products by name. "Select all" ticks every product shown.
 *  - An entry with two units (e.g. KGS / PCS) stays in one row, with one Bill Quantity box per unit.
 *  - Tick a product to bill all its entries, or open it and tick single entries. Edit a box to bill less; set it to 0 / blank to skip that unit.
 *  - Every billed entry is its own line on the voucher.
 *  - Row quantities are worked out in buildBillingRows() above.
 *  - Print makes the voucher PDF (A4 / A5). Export CSV downloads the list.
 * Stock is added on the separate Entry page.
 */
export default function Billing() {
  const toast = useToast()
  const now = useNow()

  const { data, loading, error, reload } = useAsyncData(load)
  const [products, units, stock, stockEntries, billed] = data ?? [[], [], [], [], {}]

  // One row per Products IN entry that still has quantity left to bill.
  const rows = useMemo(
    () => buildBillingRows({ entries: stockEntries, billed, stock, products, units }),
    [stockEntries, billed, stock, products, units],
  )

  // Per-box edits: { [lineKey]: { quantity?, selected? } }
  const [edits, setEdits] = useState({})
  const patchEdit = (key, patch) =>
    setEdits((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }))

  // Rows with the current ticks and typed quantities merged in.
  const tableRows = rows.map((row) => ({
    ...row,
    lines: row.lines.map((l) => {
      const e = edits[l.key] ?? {}
      // Every box always shows its value (default = full available quantity of this entry).
      return { ...l, quantity: e.quantity ?? String(l.available), selected: Boolean(e.selected) }
    }),
  }))
  const productGroups = groupByProduct(tableRows)
  const orderedRows = productGroups.flatMap((g) => g.rows)
  const entries = orderedRows.flatMap((r) => r.lines) // every unit of every row

  const [search, setSearch] = useState('')
  const query = search.trim().toLowerCase()

  // The open product is kept in the URL (/billing?product=3), so browser Back works too.
  const [searchParams, setSearchParams] = useSearchParams()
  const activeId = searchParams.get('product')
  const activeGroup = productGroups.find((g) => String(g.productId) === activeId)
  const openProduct = (productId) => setSearchParams({ product: String(productId) })
  const goBack = () => setSearchParams({})

  // Inside a product only that product is shown; otherwise the (searched) product list.
  const visibleGroups = activeGroup
    ? [activeGroup]
    : productGroups.filter((g) => g.name.toLowerCase().includes(query))
  const visibleLines = visibleGroups.flatMap((g) => g.rows.flatMap((r) => r.lines))

  const [submitting, setSubmitting] = useState(false)
  const [lastVoucher, setLastVoucher] = useState('')
  const [lastBill, setLastBill] = useState(null) // last submitted voucher, used by Print
  const [billError, setBillError] = useState('')
  const [paper] = useState(getPaperSize) // paper size is no longer chosen on this page
  const [printBill, setPrintBill] = useState(null) // bill waiting in the print popup
  const [createdBill, setCreatedBill] = useState(null) // popup shown after Submit Billing

  const qtyValid = (e) => {
    const q = String(e.quantity).trim()
    return QTY_RE.test(q) && Number(q) > 0
  }
  const qtyWithinStock = (e) => Number(e.quantity) <= e.available
  // Blank or 0 in a box = that unit is not billed and stays in stock.
  const isSkipped = (e) => {
    const q = String(e.quantity).trim()
    return q === '' || (QTY_RE.test(q) && Number(q) === 0)
  }
  const ticked = entries.filter((e) => e.selected) // units of ticked rows
  const selected = ticked.filter((e) => !isSkipped(e)) // units that will really be billed
  const selectedRows = orderedRows.filter((r) => r.lines.some((l) => l.selected && !isSkipped(l)))
  const totalQuantity = selected.reduce((sum, e) => sum + (qtyValid(e) ? Number(e.quantity) : 0), 0)
  const allSelected = visibleLines.length > 0 && visibleLines.every((l) => l.selected)

  // Tick / untick the given boxes. A newly ticked or unticked box goes back to the full amount;
  // a box that is already ticked keeps the quantity typed in it.
  const setTicked = (lines, checked) =>
    setEdits((prev) => {
      const next = { ...prev }
      lines.forEach((l) => {
        if (checked && next[l.key]?.selected) return
        next[l.key] = { selected: checked, quantity: undefined }
      })
      return next
    })

  const validateSelected = () => {
    if (selected.length === 0) {
      toast.error('Tick an entry and enter a quantity for at least one unit.')
      return false
    }
    const invalid = selected.find((e) => !qtyValid(e))
    if (invalid) {
      toast.error(`${invalid.name}: enter a quantity greater than 0 (up to 3 decimals).`)
      return false
    }
    const over = selected.find((e) => !qtyWithinStock(e))
    if (over) {
      toast.error(
        `${over.name}: you can bill at most ${formatQtyWithUnit(over.available, over.unit)}.`,
      )
      return false
    }
    return true
  }

  const handleSubmitBilling = async () => {
    if (submitting || !validateSelected()) return
    const billedKeys = ticked.map((e) => e.key) // reset every unit of the ticked rows
    const billedItems = selected.map((e) => ({
      name: e.name,
      quantity: Number(e.quantity),
      unit: e.unit,
    }))

    setSubmitting(true)
    setBillError('')
    try {
      const voucher = await createBilling(
        // One item per entry line: same product entries are sent separately.
        selected.map((e) => ({
          product_id: e.productId,
          unit_id: e.unitId,
          quantity: Number(e.quantity),
        })),
      )
      const label = formatVoucher(voucher.voucher_number)
      const bill = {
        voucherNumber: voucher.voucher_number,
        date: voucher.voucher_date ?? new Date(),
        items: billedItems,
      }
      saveBilled(selected) // deduct from these exact entry rows
      setLastVoucher(label)
      setLastBill(bill)
      setCreatedBill(bill) // open the "voucher created" popup with the Print button
      // Reset the billed rows; whatever is left in stock shows again, unticked.
      setEdits((prev) => {
        const next = { ...prev }
        billedKeys.forEach((key) => delete next[key])
        return next
      })
      toast.success(`Billing submitted. Voucher ${label} created.`)
      reload()
    } catch (err) {
      const message = getErrorMessage(err)
      setBillError(message)
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  const toPrintItems = (list) =>
    list.map((e) => ({ name: e.name, quantity: Number(e.quantity), unit: e.unit }))

  // Which bill to print: ticked entries -> last submitted voucher -> every entry in the list.
  // Entries printed before billing are a draft: they have no voucher ID yet.
  const resolveBill = () => {
    if (selected.length > 0) {
      if (!validateSelected()) return null
      return { voucherNumber: null, date: new Date(), items: toPrintItems(selected) }
    }
    if (lastBill) return lastBill
    if (entries.length > 0) {
      if (entries.some((e) => !qtyValid(e) || !qtyWithinStock(e))) {
        toast.error('Check the bill quantities before printing.')
        return null
      }
      return { voucherNumber: null, date: new Date(), items: toPrintItems(entries) }
    }
    return null
  }

  // The printer icon opens a small menu: Print / Download / Share.
  const openPrintMenu = () => {
    const bill = resolveBill()
    if (bill) setPrintBill(bill)
  }

  // Export the Available Stock list (with the bill quantities and ticks) as CSV.
  const exportCsv = () => {
    if (entries.length === 0) {
      toast.error('There is nothing to export.')
      return
    }

    downloadCsv(`mothys-billing-${todayStamp()}.csv`, [
      ['S.No', 'Product', 'Date & Time', 'Unit', 'Available Quantity', 'Bill Quantity', 'Selected'],
      ...orderedRows.flatMap((row, i) =>
        row.lines.map((en) => [
          i + 1,
          en.name,
          formatDateTime(row.createdAt),
          en.unit,
          en.available,
          en.quantity,
          en.selected ? 'Yes' : 'No',
        ]),
      ),
    ])
  }

  // Called once when the print popup opens (Print / Download / Share live in PdfActionsModal).
  const buildPdf = () => buildVoucherPdf({ ...printBill, paper })

  return (
    <>
      <style>{`
        .qty-input.qty-locked {
          opacity: .55;
          background: var(--surface-2);
        }

        .qty-input.qty-locked input {
          cursor: not-allowed;
        }

        .bill-tools {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
          padding: 14px 18px;
        }

        .bill-title {
          margin-right: auto;
          font-weight: 750;
          color: var(--navy);
        }

        .bill-search {
          flex: 0 1 340px;
          display: flex;
          align-items: center;
          gap: 8px;
          height: 40px;
          padding: 0 12px;
          border: 1px solid var(--border);
          border-radius: 9px;
          background: #fff;
          color: var(--muted);
        }

        .bill-search:focus-within {
          border-color: var(--royal);
        }

        .bill-search input {
          flex: 1;
          min-width: 0;
          border: 0;
          outline: 0;
          background: transparent;
          font: inherit;
          font-size: 13px;
          color: var(--navy);
        }

        .bill-search button,
        .group-toggle {
          display: inline-flex;
          align-items: center;
          padding: 0;
          border: 0;
          background: none;
          color: inherit;
          font: inherit;
          cursor: pointer;
        }

        .bill-table {
          width: 100%;
          min-width: 760px;
          table-layout: fixed;
        }

        .bill-table th.chk,
        .bill-table td.chk {
          text-align: center;
        }

        .bill-table input[type='checkbox'] {
          width: 16px;
          height: 16px;
          accent-color: var(--royal);
          cursor: pointer;
        }

        .bill-table .group-row {
          cursor: pointer;
        }

        .bill-table .group-row:hover td {
          background: var(--royal-tint-2);
        }

        .group-toggle {
          text-align: left;
        }

        .group-end {
          text-align: right;
        }

        .group-name {
          min-width: 0;
          overflow-wrap: anywhere;
          font-size: 14px;
          font-weight: 700;
          color: var(--navy);
        }

        .group-meta {
          display: inline-flex;
          align-items: center;
          gap: 16px;
          white-space: nowrap;
          font-size: 13px;
          color: var(--muted);
        }

        .group-picked {
          font-weight: 650;
          color: var(--royal);
        }

        .group-bad {
          color: var(--red);
        }

        .bill-table .entry-row td:first-child {
          box-shadow: inset 3px 0 0 var(--royal);
        }

        .bill-table .entry-row.row-selected td {
          background: var(--royal-tint-2);
        }

        .entry-no,
        .entry-date {
          color: var(--muted);
        }

        .qty-stack {
          display: flex;
          flex-direction: row;
          flex-wrap: nowrap;
          align-items: center;
          gap: 10px;
          padding: 2px 0;
        }

        .qty-item {
          display: flex;
          align-items: center;
          gap: 4px;
          flex: 0 0 auto;
        }

        .qty-stack .qty-input {
          flex: 0 0 auto;
          width: 104px;
          min-width: 0;
          height: 34px;
          padding: 0 8px;
          font-size: 13px;
        }

        .qty-stack .qty-input input {
          width: 100%;
          min-width: 0;
          font-size: 13px;
        }

        .qty-stack .qty-input span {
          font-size: 12px;
          white-space: nowrap;
        }

        /* ---------- Voucher created popup (same look as the Reports voucher card) ---------- */
        .vm-backdrop {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: grid;
          place-items: center;
          padding: 16px;
          background: rgba(var(--shadow-rgb), .45);
          animation: vmFade .15s ease;
        }

        @keyframes vmFade {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        .vm-card {
          width: 100%;
          max-width: 560px;
          max-height: 90vh;
          display: flex;
          flex-direction: column;
          background: #fff;
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 20px 50px rgba(var(--shadow-rgb), .25);
        }

        .vm-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 18px 22px;
          border-bottom: 1px solid var(--border);
        }

        .vm-title {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
        }

        .vm-icon {
          flex: 0 0 42px;
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          border-radius: 11px;
          background: var(--royal-tint);
          color: var(--royal);
        }

        .vm-icon-success {
          background: #e7f7ee;
          color: #0caa58;
        }

        .vm-title h3 {
          margin: 0;
          font-size: 16px;
          font-weight: 750;
          color: var(--navy);
        }

        .vm-title p {
          margin: 4px 0 0;
          font-size: 12px;
          color: var(--muted);
        }

        .vm-close {
          width: 34px;
          height: 34px;
          display: grid;
          place-items: center;
          border: 0;
          border-radius: 9px;
          background: var(--surface-2);
          color: var(--muted);
          cursor: pointer;
        }

        .vm-close:hover {
          background: var(--royal-tint);
          color: var(--royal);
        }

        .vm-body {
          padding: 20px 22px;
          overflow-y: auto;
        }

        .vm-label {
          display: block;
          margin-bottom: 8px;
          font-size: 12px;
          font-weight: 700;
          color: var(--muted);
        }

        .vm-meta {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
          margin-bottom: 20px;
        }

        .vm-value {
          font-size: 14px;
          font-weight: 700;
          color: var(--navy);
        }

        .vm-lines {
          border: 1px solid var(--border);
          border-radius: 12px;
          overflow: hidden;
        }

        .vm-line {
          display: grid;
          grid-template-columns: 1fr 150px;
          align-items: center;
          gap: 12px;
          padding: 12px 16px;
          border-top: 1px solid var(--row-border);
          font-size: 13px;
          color: var(--navy);
        }

        .vm-line:first-child {
          border-top: 0;
        }

        .vm-line-head {
          background: var(--surface-2);
          color: var(--muted);
          font-size: 12px;
          font-weight: 600;
        }

        .vm-line-total {
          background: var(--surface-2);
        }

        .vm-line b {
          font-weight: 700;
          color: var(--navy);
        }

        .vm-foot {
          display: flex;
          flex-wrap: wrap;
          justify-content: flex-end;
          align-items: center;
          gap: 10px;
          padding: 14px 22px;
          border-top: 1px solid var(--border);
        }

        .vm-print {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          margin-right: auto;
        }

        .vm-btn {
          min-height: 40px;
          padding: 0 18px;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          border: 1px solid var(--border);
          border-radius: 9px;
          background: #fff;
          color: var(--muted);
          font-size: 13px;
          font-weight: 650;
          cursor: pointer;
        }

        .vm-btn:hover {
          background: var(--surface-2);
          color: var(--royal);
        }

        .vm-btn.primary {
          background: var(--royal);
          border-color: var(--royal);
          color: #fff;
        }

        .vm-btn.primary:hover {
          background: var(--royal-hover);
        }

        @media (max-width: 700px) {
          .vm-meta {
            grid-template-columns: 1fr;
          }

          .vm-line {
            grid-template-columns: 1fr;
            gap: 8px;
          }

          .vm-print {
            width: 100%;
            margin-right: 0;
          }

          .vm-print .vm-btn {
            flex: 1;
            justify-content: center;
          }
        }
      `}</style>

      <div className="page-head">
        <h1>Billing</h1>
        <div className="page-head-tools">
          {/* <span className="chip">
            <Calendar size={16} />
            {formatDate(now)}
          </span> */}
          <span className="chip">
            <Clock size={16} />
            {formatTime(now)}
          </span>
        </div>
      </div>

      <div className="stack">
        <div className="table-card">
          <div className="bill-tools">
            {activeGroup ? (
              <>
                <button type="button" className="btn btn-outline" onClick={goBack}>
                  <ArrowLeft size={16} />
                  Back
                </button>
                <span className="bill-title">{activeGroup.name}</span>
              </>
            ) : (
              <>
                <span className="bill-title">Billing List</span>
                <label className="bill-search">
                  <Search size={16} />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search product..."
                    aria-label="Search product"
                  />
                  {search && (
                    <button type="button" onClick={() => setSearch('')} aria-label="Clear search">
                      <X size={15} />
                    </button>
                  )}
                </label>
              </>
            )}
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setTicked(visibleLines, !allSelected)}
              disabled={visibleLines.length === 0}
            >
              {allSelected ? <CheckSquare size={16} /> : <Square size={16} />}
              {allSelected ? 'Unselect all' : 'Select all'}
            </button>
          </div>
          <div className="table-scroll">
            <table className="data bill-table">
              <colgroup>
                <col style={{ width: 80 }} />
                <col style={{ width: '32%' }} />
                <col style={{ width: 56 }} />
                <col style={{ width: '26%' }} />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>{activeGroup ? 'Date & Time' : 'Product'}</th>
                  <th className="chk">
                    <TriCheckbox
                      lines={visibleLines}
                      onChange={(checked) => setTicked(visibleLines, checked)}
                      label="Select all products shown"
                    />
                  </th>
                  <th>{activeGroup ? 'Available' : ''}</th>
                  <th>{activeGroup ? 'Bill Quantity' : ''}</th>
                </tr>
              </thead>
              <tbody>
                {visibleGroups.map((group, i) => {
                  const lines = group.rows.flatMap((r) => r.lines)
                  const tickedCount = group.rows.filter((r) =>
                    r.lines.some((l) => l.selected),
                  ).length
                  const hasBad = lines.some(
                    (l) => l.selected && !isSkipped(l) && (!qtyValid(l) || !qtyWithinStock(l)),
                  )
                  const open = Boolean(activeGroup)
                  return (
                    <Fragment key={group.productId}>
                      {!open && (
                        <tr className="group-row" onClick={() => openProduct(group.productId)}>
                          <td>{i + 1}</td>
                          <td>
                            {/* the click is handled by the row */}
                            <button type="button" className="group-toggle">
                              <span className="group-name">{group.name}</span>
                            </button>
                          </td>
                          <td className="chk" onClick={(e) => e.stopPropagation()}>
                            <TriCheckbox
                              lines={lines}
                              onChange={(checked) => setTicked(lines, checked)}
                              label={`Select all ${group.name} entries`}
                            />
                          </td>
                          <td colSpan={2} className="group-end">
                            <span className="group-meta">
                              {hasBad && <span className="group-bad">Check quantity</span>}
                              {tickedCount > 0 && (
                                <span className="group-picked">{tickedCount} selected</span>
                              )}
                              <span>
                                {group.rows.length} {group.rows.length === 1 ? 'No' : 'Nos'}
                              </span>
                              <ChevronRight size={18} />
                            </span>
                          </td>
                        </tr>
                      )}

                      {open &&
                        group.rows.map((row, j) => (
                          <tr
                            key={row.key}
                            className={`entry-row ${row.lines.some((l) => l.selected) ? 'row-selected' : ''}`}
                          >
                            <td className="entry-no">{j + 1}</td>
                            <td className="entry-date">
                              {row.createdAt ? formatDateTime(row.createdAt) : 'No entry date'}
                            </td>
                            <td className="chk">
                              <TriCheckbox
                                lines={row.lines}
                                onChange={(checked) => setTicked(row.lines, checked)}
                                label={`Select ${group.name} entry ${j + 1}`}
                              />
                            </td>
                            <td>
                              {row.lines
                                .map((l) => formatQtyWithUnit(l.available, l.unit))
                                .join(' / ')}
                            </td>
                            <td>
                              <div className="qty-stack">
                                {row.lines.map((en) => {
                                  const bad = !qtyValid(en) || !qtyWithinStock(en)
                                  return (
                                    <div className="qty-item" key={en.key}>
                                      <label
                                        className={`qty-input ${en.selected ? '' : 'qty-locked'}`}
                                        style={
                                          en.selected && !isSkipped(en) && bad
                                            ? { borderColor: 'var(--red)' }
                                            : undefined
                                        }
                                        title={
                                          en.selected
                                            ? undefined
                                            : 'Tick the entry to edit the quantity'
                                        }
                                      >
                                        <input
                                          inputMode="decimal"
                                          value={en.quantity}
                                          onChange={(e) =>
                                            patchEdit(en.key, { quantity: e.target.value })
                                          }
                                          aria-label={`Bill quantity (${en.unit})`}
                                          disabled={!en.selected}
                                        />
                                        <span>{en.unit}</span>
                                      </label>
                                    </div>
                                  )
                                })}
                              </div>
                            </td>
                          </tr>
                        ))}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
          <TableState
            loading={loading && entries.length === 0}
            error={error}
            empty={!loading && !error && visibleGroups.length === 0}
            emptyText={
              entries.length === 0
                ? 'No stock available. Add stock on the Entry page first.'
                : `No product matches "${search.trim()}".`
            }
            onRetry={reload}
          />
        </div>

        {selectedRows.length > 0 && (
          <div className="table-card">
            <div className="bill-tools">
              <span className="bill-title">Chosen Entries</span>
            </div>
            <div className="table-scroll">
              <table className="data">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Date &amp; Time</th>
                    <th>Bill Quantity</th>
                    <th>Remove</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedRows.map((row) => (
                    <tr key={row.key}>
                      <td>{row.name}</td>
                      <td>{row.createdAt ? formatDateTime(row.createdAt) : 'No entry date'}</td>
                      <td>
                        {row.lines
                          .filter((l) => l.selected && !isSkipped(l))
                          .map((l, i) => (
                            <Fragment key={l.key}>
                              {i > 0 && ' / '}
                              {qtyValid(l) && qtyWithinStock(l) ? (
                                formatQtyWithUnit(Number(l.quantity), l.unit)
                              ) : (
                                <span style={{ color: 'var(--red)' }}>
                                  Check {l.unit} quantity
                                </span>
                              )}
                            </Fragment>
                          ))}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => setTicked(row.lines, false)}
                          aria-label={`Remove ${row.name} entry`}
                        >
                          <X size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {billError && <div className="form-error">{billError}</div>}

        <div className="bill-bar">
          <span className="pill pill-amber">Selected Entries: {selectedRows.length}</span>
          <span className="pill pill-green">Total Quantity: {formatQty(totalQuantity)}</span>

          <button
            type="button"
            className="btn btn-outline"
            onClick={exportCsv}
            disabled={entries.length === 0}
            title="Download the stock list as CSV"
          >
            <Download size={16} />
            Export CSV
          </button>

          <button
            type="button"
            className="btn btn-outline"
            onClick={openPrintMenu}
            disabled={selected.length === 0 && !lastBill && entries.length === 0}
            aria-label="Print"
            title={
              selected.length > 0
                ? 'Print / share the selected entries'
                : lastBill
                  ? `Print / share voucher ${lastVoucher}`
                  : 'Print / share all entries in the list'
            }
          >
            <Printer size={18} />
          </button>

          <div className="bill-note">
            Voucher ID is generated on Submit Billing
            {lastVoucher && <strong>Last: {lastVoucher}</strong>}
          </div>
          <button
            type="button"
            className="btn btn-success"
            disabled={submitting || selected.length === 0}
            onClick={handleSubmitBilling}
          >
            {submitting && <span className="spinner" />}
            Submit Billing
          </button>
        </div>
      </div>

      {printBill && (
        <PdfActionsModal
          title="Print voucher"
          build={buildPdf}
          onClose={() => setPrintBill(null)}
        />
      )}

      {createdBill && (
        <VoucherCreatedModal
          bill={createdBill}
          paper={paper}
          onClose={() => setCreatedBill(null)}
        />
      )}
    </>
  )
}
