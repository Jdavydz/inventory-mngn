# Enterprise Accounting - Developer Quick Reference

## 🎯 Frontend UI Implementation Guide

This guide helps you build the UI for the enterprise accounting features. All backend APIs and React Query hooks are ready to use.

---

## 1. Accounting Periods UI

### Location
Add a new tab in `app/src/pages/accounting/Accounting.tsx`

### Hook Usage
```typescript
import {
  useAccountingPeriods,
  useCreatePeriod,
  useCreateMonthlyPeriods,
  useClosePeriod,
  useReopenPeriod,
  useLockPeriod,
  useUnlockPeriod,
} from "../../hooks/useApi";

// In your component:
const { data: periods, isLoading } = useAccountingPeriods();
const { mutate: close } = useClosePeriod();
const { mutate: lock } = useLockPeriod();
const { mutate: reopen } = useReopenPeriod();
const { mutate: unlock } = useUnlockPeriod();
const { mutate: createMonthly } = useCreateMonthlyPeriods();
```

### Data Structure
```typescript
interface AccountingPeriod {
  id: number;
  name: string;
  start_date: string; // ISO format
  end_date: string;
  status: 'open' | 'closed' | 'locked';
  closed_by_id?: number;
  closed_at?: string;
  locked_by_id?: number;
  locked_at?: string;
  closed_by?: User;
  locked_by?: User;
  created_at: string;
  updated_at: string;
}
```

### UI Components Needed
```tsx
// Periods List Table
<table>
  <thead>
    <tr>
      <th>Period Name</th>
      <th>Start Date</th>
      <th>End Date</th>
      <th>Status</th>
      <th>Actions</th>
    </tr>
  </thead>
  <tbody>
    {periods?.map(period => (
      <tr key={period.id}>
        <td>{period.name}</td>
        <td>{formatDate(period.start_date)}</td>
        <td>{formatDate(period.end_date)}</td>
        <td>
          <StatusBadge status={period.status} />
        </td>
        <td>
          {period.status === 'open' && (
            <Button onClick={() => close(period.id)}>Close</Button>
          )}
          {period.status === 'closed' && (
            <>
              <Button onClick={() => lock(period.id)}>Lock</Button>
              <Button onClick={() => reopen(period.id)}>Reopen</Button>
            </>
          )}
          {period.status === 'locked' && (
            <Button onClick={() => unlock(period.id)}>Unlock</Button>
          )}
        </td>
      </tr>
    ))}
  </tbody>
</table>

// Status Badge Component
function StatusBadge({ status }: { status: PeriodStatus }) {
  const config = {
    open: { label: 'Open', color: 'green', icon: '🟢' },
    closed: { label: 'Closed', color: 'yellow', icon: '🟡' },
    locked: { label: 'Locked', color: 'red', icon: '🔒' },
  };
  const { label, color, icon } = config[status];
  return <span className={`badge badge-${color}`}>{icon} {label}</span>;
}

// Create Monthly Periods Form
<form onSubmit={handleSubmit}>
  <Select label="Year" name="year">
    {[2024, 2025, 2026, 2027].map(year => (
      <option key={year} value={year}>{year}</option>
    ))}
  </Select>
  <Button type="submit">Generate Monthly Periods</Button>
</form>
```

### Error Handling
```typescript
const { mutate: close, error } = useClosePeriod();

// Handle error
if (error) {
  toast.error(error.response?.data?.message || 'Failed to close period');
}
```

---

## 2. Approvals Dashboard UI

### Location
New tab in `app/src/pages/accounting/Accounting.tsx` or dedicated page

### Hook Usage
```typescript
import {
  usePendingApprovals,
  useApprovalHistory,
  useApproveDocument,
  useRejectDocument,
} from "../../hooks/useApi";

const { data: pendingApprovals } = usePendingApprovals();
const { data: history } = useApprovalHistory();
const { mutate: approve } = useApproveDocument();
const { mutate: reject } = useRejectDocument();
```

### Data Structure
```typescript
interface DocumentApproval {
  id: number;
  document_type: 'journal_entry' | 'credit_note' | 'debit_note' | 'adjustment';
  document_id: number;
  submitted_by_id: number;
  approved_by_id?: number;
  rejected_by_id?: number;
  status: 'pending' | 'approved' | 'rejected';
  submitted_at: string;
  approved_at?: string;
  rejected_at?: string;
  rejection_reason?: string;
  submitted_by?: User;
  approved_by?: User;
  rejected_by?: User;
  // Related document (loaded via backend)
  document?: JournalEntry | CreditNote | DebitNote;
}
```

### UI Components Needed
```tsx
// Pending Approvals Section
<section>
  <h3>Pending Approvals</h3>
  {pendingApprovals?.map(approval => (
    <Card key={approval.id}>
      <CardHeader>
        <Badge>{approval.document_type.replace('_', ' ').toUpperCase()}</Badge>
        <span>Submitted by {approval.submitted_by?.name}</span>
        <span>{formatDate(approval.submitted_at)}</span>
      </CardHeader>
      <CardBody>
        {/* Display document details based on type */}
        {approval.document_type === 'credit_note' && (
          <div>
            <p>Customer: {approval.document?.customer?.name}</p>
            <p>Amount: {formatCurrency(approval.document?.total)}</p>
            <p>Reason: {approval.document?.reason}</p>
          </div>
        )}
        {/* Similar for other document types */}
      </CardBody>
      <CardFooter>
        <Button
          variant="success"
          onClick={() => approve(approval.id)}
        >
          Approve
        </Button>
        <Button
          variant="danger"
          onClick={() => setRejectModalOpen(approval.id)}
        >
          Reject
        </Button>
      </CardFooter>
    </Card>
  ))}
</section>

// Rejection Modal
<Modal open={rejectModalOpen} onClose={() => setRejectModalOpen(null)}>
  <form onSubmit={handleReject}>
    <Textarea
      label="Rejection Reason"
      name="reason"
      required
      placeholder="Explain why this is being rejected..."
    />
    <Button type="submit">Reject</Button>
  </form>
</Modal>
```

---

## 3. Credit Notes UI

### Location
New page at `app/src/pages/sales/CreditNotes.tsx` or modal in Sales page

### Hook Usage
```typescript
import {
  useCreditNotes,
  useCreateCreditNote,
  useApproveCreditNote,
  useRejectCreditNote,
} from "../../hooks/useApi";

const { data: creditNotes } = useCreditNotes();
const { mutate: create } = useCreateCreditNote();
const { mutate: approve } = useApproveCreditNote();
const { mutate: reject } = useRejectCreditNote();
```

### Data Structure
```typescript
interface CreditNote {
  id: number;
  credit_note_number: string;
  sale_id?: number;
  customer_id: number;
  location_id: number;
  issued_by_id: number;
  issue_date: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  reason: 'return' | 'discount' | 'error_correction' | 'other';
  notes?: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'rejected';
  customer?: Customer;
  sale?: Sale;
  location?: Location;
  issued_by?: User;
  items?: CreditNoteItem[];
  created_at: string;
  updated_at: string;
}

interface CreditNoteItem {
  id: number;
  credit_note_id: number;
  product_id?: number;
  description: string;
  quantity: number;
  unit_price: number;
  discount: number;
  total: number;
  product?: Product;
}
```

### UI Components Needed
```tsx
// Credit Notes List
<table>
  <thead>
    <tr>
      <th>Credit Note #</th>
      <th>Customer</th>
      <th>Date</th>
      <th>Amount</th>
      <th>Reason</th>
      <th>Status</th>
      <th>Actions</th>
    </tr>
  </thead>
  <tbody>
    {creditNotes?.map(cn => (
      <tr key={cn.id}>
        <td>{cn.credit_note_number}</td>
        <td>{cn.customer?.name}</td>
        <td>{formatDate(cn.issue_date)}</td>
        <td>{formatCurrency(cn.total)}</td>
        <td>{cn.reason}</td>
        <td><StatusBadge status={cn.status} /></td>
        <td>
          {cn.status === 'pending_approval' && (
            <>
              <Button onClick={() => approve(cn.id)}>Approve</Button>
              <Button onClick={() => reject({ id: cn.id, reason: '...' })}>Reject</Button>
            </>
          )}
        </td>
      </tr>
    ))}
  </tbody>
</table>

// Create Credit Note Form
<form onSubmit={handleSubmit}>
  <Select label="Customer" name="customer_id" required>
    {customers?.map(c => (
      <option key={c.id} value={c.id}>{c.name}</option>
    ))}
  </Select>
  
  <Select label="Location" name="location_id" required>
    {locations?.map(l => (
      <option key={l.id} value={l.id}>{l.name}</option>
    ))}
  </Select>
  
  <Input type="date" label="Issue Date" name="issue_date" required />
  
  <Select label="Reason" name="reason" required>
    <option value="return">Return</option>
    <option value="discount">Discount</option>
    <option value="error_correction">Error Correction</option>
    <option value="other">Other</option>
  </Select>
  
  <Textarea label="Notes" name="notes" />
  
  <div>
    <h4>Line Items</h4>
    {items.map((item, idx) => (
      <div key={idx} className="item-row">
        <Select
          label="Product"
          value={item.product_id}
          onChange={e => updateItem(idx, 'product_id', e.target.value)}
        >
          {products?.map(p => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </Select>
        <Input
          type="number"
          label="Quantity"
          value={item.quantity}
          onChange={e => updateItem(idx, 'quantity', e.target.value)}
        />
        <Input
          type="number"
          label="Unit Price"
          value={item.unit_price}
          onChange={e => updateItem(idx, 'unit_price', e.target.value)}
        />
        <Input
          type="number"
          label="Discount"
          value={item.discount}
          onChange={e => updateItem(idx, 'discount', e.target.value)}
        />
        <Button onClick={() => removeItem(idx)}>Remove</Button>
      </div>
    ))}
    <Button onClick={addItem}>Add Item</Button>
  </div>
  
  <div className="totals">
    <p>Subtotal: {formatCurrency(calculateSubtotal())}</p>
    <p>Discount: {formatCurrency(calculateDiscount())}</p>
    <p>Tax: {formatCurrency(calculateTax())}</p>
    <p><strong>Total: {formatCurrency(calculateTotal())}</strong></p>
  </div>
  
  <Button type="submit">Create Credit Note</Button>
</form>
```

---

## 4. Debit Notes UI

### Location
New page at `app/src/pages/purchases/DebitNotes.tsx` or modal in Purchases page

### Hook Usage
```typescript
import {
  useDebitNotes,
  useCreateDebitNote,
  useApproveDebitNote,
  useRejectDebitNote,
} from "../../hooks/useApi";

const { data: debitNotes } = useDebitNotes();
const { mutate: create } = useCreateDebitNote();
const { mutate: approve } = useApproveDebitNote();
const { mutate: reject } = useRejectDebitNote();
```

### Data Structure
```typescript
interface DebitNote {
  id: number;
  debit_note_number: string;
  purchase_id?: number;
  supplier_id: number;
  location_id: number;
  issued_by_id: number;
  issue_date: string;
  subtotal: number;
  tax: number;
  total: number;
  reason: 'return' | 'quality_issue' | 'error_correction' | 'other';
  notes?: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'rejected';
  supplier?: Supplier;
  purchase?: Purchase;
  location?: Location;
  issued_by?: User;
  items?: DebitNoteItem[];
  created_at: string;
  updated_at: string;
}

interface DebitNoteItem {
  id: number;
  debit_note_id: number;
  product_id?: number;
  description: string;
  quantity: number;
  unit_cost: number;
  total: number;
  product?: Product;
}
```

### UI Components
Similar structure to Credit Notes, but:
- Use "Supplier" instead of "Customer"
- Use "Unit Cost" instead of "Unit Price"
- No discount field in line items
- Reasons: return, quality_issue, error_correction, other

---

## 5. Period Lock Warnings

### Implementation
```typescript
// In date pickers and form validations
import { useAccountingPeriods } from "../../hooks/useApi";

function TransactionForm() {
  const { data: periods } = useAccountingPeriods();
  
  const isDateLocked = (date: string) => {
    return periods?.some(p => 
      p.status === 'locked' && 
      date >= p.start_date && 
      date <= p.end_date
    );
  };
  
  const handleDateChange = (date: string) => {
    if (isDateLocked(date)) {
      toast.error(`Cannot post to locked period. Please select a different date.`);
      return;
    }
    setFormData({ ...formData, date });
  };
  
  return (
    <Input
      type="date"
      label="Transaction Date"
      onChange={e => handleDateChange(e.target.value)}
      className={isDateLocked(formData.date) ? 'input-error' : ''}
    />
  );
}
```

### Toast Error Handling
```typescript
const { mutate: createEntry, error } = useCreateJournalEntry();

useEffect(() => {
  if (error) {
    const message = error.response?.data?.message;
    if (message?.includes('locked period')) {
      toast.error('❌ ' + message, { duration: 5000 });
    } else {
      toast.error('Failed to create journal entry');
    }
  }
}, [error]);
```

---

## 6. Enhanced Journal Entries

### Add Status Display
```tsx
// In journal entries list
<td>
  <StatusBadge status={entry.status} />
  {entry.approved_by && (
    <div className="approval-info">
      Approved by {entry.approved_by.name} on {formatDate(entry.approved_at)}
    </div>
  )}
</td>
```

### Status Badge
```tsx
function JournalStatusBadge({ status }: { status: JournalEntry['status'] }) {
  const config = {
    draft: { label: 'Draft', color: 'gray', icon: '📝' },
    pending_approval: { label: 'Pending Approval', color: 'yellow', icon: '⏳' },
    posted: { label: 'Posted', color: 'green', icon: '✅' },
    rejected: { label: 'Rejected', color: 'red', icon: '❌' },
  };
  const { label, color, icon } = config[status];
  return <span className={`badge badge-${color}`}>{icon} {label}</span>;
}
```

---

## 📦 Reusable Components to Create

### 1. StatusBadge Component
```tsx
// app/src/components/ui/StatusBadge.tsx
interface StatusBadgeProps {
  status: string;
  variant?: 'period' | 'approval' | 'document';
}

export function StatusBadge({ status, variant = 'document' }: StatusBadgeProps) {
  // Implementation with color mapping
}
```

### 2. ApprovalCard Component
```tsx
// app/src/components/accounting/ApprovalCard.tsx
interface ApprovalCardProps {
  approval: DocumentApproval;
  onApprove: () => void;
  onReject: (reason: string) => void;
}

export function ApprovalCard({ approval, onApprove, onReject }: ApprovalCardProps) {
  // Reusable approval card with document details
}
```

### 3. LineItemsEditor Component
```tsx
// app/src/components/accounting/LineItemsEditor.tsx
interface LineItem {
  product_id?: number;
  description: string;
  quantity: number;
  unit_price: number;
  discount?: number;
}

interface LineItemsEditorProps {
  items: LineItem[];
  onChange: (items: LineItem[]) => void;
  type: 'credit' | 'debit';
}

export function LineItemsEditor({ items, onChange, type }: LineItemsEditorProps) {
  // Reusable line items editor with add/remove/calculate logic
}
```

---

## 🎨 Styling Recommendations

### Status Colors
```css
.badge-open, .badge-success { background: #10b981; color: white; }
.badge-closed, .badge-warning { background: #f59e0b; color: white; }
.badge-locked, .badge-danger { background: #ef4444; color: white; }
.badge-pending { background: #fbbf24; color: black; }
.badge-approved { background: #10b981; color: white; }
.badge-rejected { background: #ef4444; color: white; }
.badge-draft { background: #9ca3af; color: white; }
```

### Layout Classes
```css
.approval-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1rem;
}

.period-actions {
  display: flex;
  gap: 0.5rem;
  justify-content: flex-end;
}

.line-items-table {
  width: 100%;
  border-collapse: collapse;
}
```

---

## ⚡ Performance Tips

1. **Use React Query's `placeholderData`** for smoother UX:
```typescript
const { data: creditNotes } = useCreditNotes({ placeholderData: [] });
```

2. **Optimistic Updates** for quick actions:
```typescript
const { mutate: approve } = useApproveDocument({
  onMutate: async (id) => {
    await queryClient.cancelQueries({ queryKey: ['approvals-pending'] });
    const previous = queryClient.getQueryData(['approvals-pending']);
    queryClient.setQueryData(['approvals-pending'], (old: any[]) =>
      old.filter(a => a.id !== id)
    );
    return { previous };
  },
  onError: (err, id, context) => {
    queryClient.setQueryData(['approvals-pending'], context.previous);
  },
});
```

3. **Debounce Search Inputs**:
```typescript
import { useDebounce } from "../../hooks/useDebounce";

const [search, setSearch] = useState('');
const debouncedSearch = useDebounce(search, 300);
const { data } = useCreditNotes({ search: debouncedSearch });
```

---

## 🚨 Error Handling Patterns

### Global Error Handler
```typescript
// In each mutation
const { mutate, error, isError } = useCreateCreditNote();

useEffect(() => {
  if (isError && error) {
    const message = error.response?.data?.message || 'An error occurred';
    const errors = error.response?.data?.errors;
    
    if (errors) {
      // Display validation errors
      Object.entries(errors).forEach(([field, messages]) => {
        toast.error(`${field}: ${messages[0]}`);
      });
    } else {
      toast.error(message);
    }
  }
}, [isError, error]);
```

### Period Lock Error
```typescript
if (error?.response?.data?.message?.includes('locked period')) {
  toast.error('❌ Cannot post to locked period. Please contact your administrator.', {
    duration: 5000,
  });
}
```

---

## ✅ Testing Checklist

Once you build the UI, test these scenarios:

### Period Management
- [ ] Create monthly periods for current year
- [ ] Close an open period
- [ ] Lock a closed period
- [ ] Try to post journal entry to locked period (should fail)
- [ ] Unlock and reopen a period

### Approvals
- [ ] View pending approvals
- [ ] Approve a credit note
- [ ] Reject a debit note with reason
- [ ] View approval history

### Credit Notes
- [ ] Create credit note for customer
- [ ] Add multiple line items
- [ ] Verify totals calculate correctly
- [ ] Approve credit note (if required)
- [ ] Check customer balance decreased

### Debit Notes
- [ ] Create debit note for supplier
- [ ] Add multiple line items
- [ ] Verify totals calculate correctly
- [ ] Approve debit note (if required)
- [ ] Check supplier balance decreased

---

## 📞 Need Help?

All hooks are documented with TypeScript types. Hover over any function in VS Code to see:
- Expected parameters
- Return types
- Usage examples

Backend APIs follow REST conventions:
- `GET` for listing/fetching
- `POST` for creating
- `PATCH` for updating
- `DELETE` for removing (not used in accounting for audit trail)

Happy coding! 🚀
