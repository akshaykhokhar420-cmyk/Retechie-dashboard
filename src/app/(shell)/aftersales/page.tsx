'use client';
import { useState } from 'react';
import { get, patch, post, when, rupees } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import { PageHead, Tabs, Status, Alert, Modal, Field, useLoad, Loading } from '@/components/ui';

export default function AfterSales() {
  const { can } = useAuth(); const toast = useToast(); const [tab, setTab] = useState<'ret' | 'war' | 'rep'>('ret');
  type Dlg = { kind: 'ret' | 'war'; x: any; status: string; refund?: boolean };
  const STAGES: [string, string][] = [['product_received', 'Product received'], ['eligible', 'Eligible for warranty'], ['rejected', 'Not eligible'], ['issue_found', 'Issue found'], ['repair_in_progress', 'Repair under process'], ['repair_completed', 'Repair completed'], ['shipped_back', 'Dispatched'], ['closed', 'Delivered']];
  const stageLabel = (k: string, s: string, l: string) => k === 'replacement' ? ({ repair_in_progress: 'Replacement under process', repair_completed: 'Replacement ready' } as Record<string, string>)[s] ?? l : l;
  const [nc, setNc] = useState(false); const [ncS, setNcS] = useState(''); const [ncI, setNcI] = useState(''); const [ncN, setNcN] = useState(''); const [ncD, setNcD] = useState(new Date().toISOString().slice(0, 10)); const [ncC, setNcC] = useState('');
  const [chg, setChg] = useState('');
  const addClaim = async () => { setNc(false); await act(() => post('/warranty-claims', { serial: ncS.trim(), issue: ncI.trim(), name: ncN.trim() || undefined, receivedDate: ncD || undefined, repairCharges: ncC.trim() !== '' ? Number(ncC) : undefined, kind: tab === 'rep' ? 'replacement' : 'warranty' }), w.reload); setNcS(''); setNcI(''); setNcN(''); setNcC(''); };
  const [issueF, setIssueF] = useState(''); const [courier, setCourier] = useState(''); const [trk, setTrk] = useState('');
  const [dlg, setDlg] = useState<Dlg | null>(null); const [note, setNote] = useState(''); const [amt, setAmt] = useState(''); const [restock, setRestock] = useState(true);
  const open = (d: Dlg) => { setNote(''); setIssueF(d.x.issue_found ?? ''); setCourier(d.x.courier ?? ''); setTrk(d.x.tracking_no ?? ''); setChg(d.x.repair_charges != null ? String(d.x.repair_charges) : ''); setAmt(String(d.x.grand_total ?? '')); setRestock(true); setDlg(d); };
  const save = async () => { if (!dlg) return; const { kind, x, status, refund } = dlg; if (refund && !(Number(amt) > 0)) { toast.err(new Error('Enter the refund amount')); return; }
    const body: any = refund ? { status, refundAmount: Number(amt), restock, adminNote: note } : { status, adminNote: note };
    if (kind === 'war' && status === 'issue_found') { if (issueF.trim().length < 3) { toast.err(new Error('Write the issue found')); return; } body.issueFound = issueF.trim(); }
    if (kind === 'war' && chg.trim() !== '' && Number(chg) >= 0) body.repairCharges = Number(chg);
    if (kind === 'war' && status === 'shipped_back') { body.courier = courier.trim(); body.trackingNo = trk.trim(); } setDlg(null);
    await act(() => patch((kind === 'ret' ? '/returns/' : '/warranty-claims/') + x.id, body), kind === 'ret' ? r.reload : w.reload); };
  const r = useLoad(() => get('/returns'), []); const w = useLoad(() => get('/warranty-claims'), []);
  const act = async (fn: () => Promise<any>, reload: () => void) => { try { await fn(); toast.ok('Saved'); reload(); } catch (e: any) { toast.err(e); } };
  return <><PageHead title="Returns & warranty" />
    <Tabs tabs={[['ret', 'Returns & refunds'], ['war', 'Warranty claims'], ['rep', 'Replacement claims']]} value={tab} onChange={setTab} />
    {tab === 'ret' ? (!r.data ? <Loading error={r.error} /> : !r.data.length ? <Alert kind="info">No return requests yet.</Alert> : r.data.map((x: any) => <div className="card" key={x.id}>
      <div className="row sp"><b>{x.return_no || '#' + x.id} · {x.order_number}</b><Status s={x.status} /></div>
      <div className="hint">{x.contact_name} · {x.contact_phone} · {rupees(x.grand_total)} · {x.payment_method} · {when(x.created_at)} · wants {x.resolution}</div>
      <p>{x.reason}{x.detail ? ' — ' + x.detail : ''}</p>{x.received_on && <div className="hint">Laptop received: {x.received_on}</div>}{x.repair_charges != null && <div className="hint"><b>Charges (admin only):</b> {rupees(x.repair_charges)}</div>}{x.issue_found && <div className="hint"><b>Issue found:</b> {x.issue_found}</div>}{x.tracking_no && <div className="hint">Return shipment: {x.courier} {x.tracking_no}</div>}{x.admin_note && <div className="hint">Note: {x.admin_note}</div>}
      {can('orders.write') && <div className="row">{(['approved', 'picked_up', 'rejected'] as const).filter((s) => s !== x.status).map((s) => <button key={s} className="btn sm" onClick={() => open({ kind: 'ret', x, status: s })}>{s.replace('_', ' ')}</button>)}
        {x.status !== 'refunded' && <button className="btn sm pri" onClick={() => open({ kind: 'ret', x, status: 'refunded', refund: true })}>Mark refunded</button>}</div>}
    </div>)) :
    (<>{can('orders.write') && <div className="row" style={{ marginBottom: 10 }}><button className="btn pri" onClick={() => setNc(true)}>{tab === 'rep' ? '+ New replacement claim' : '+ New warranty claim'}</button></div>}{!w.data ? <Loading error={w.error} /> : !w.data.filter((x: any) => (x.kind || 'warranty') === (tab === 'rep' ? 'replacement' : 'warranty')).length ? <Alert kind="info">{tab === 'rep' ? 'No replacement claims yet.' : 'No warranty claims yet.'}</Alert> : w.data.filter((x: any) => (x.kind || 'warranty') === (tab === 'rep' ? 'replacement' : 'warranty')).map((x: any) => <div className="card" key={x.id}>
      <div className="row sp"><b>{x.claim_no} · serial {x.serial_number || '—'}{x.order_number ? ' · order ' + x.order_number : ''}</b><Status s={x.status} /></div>
      <div className="hint">{x.contact_name} · {x.contact_phone} · {x.contact_email} · {when(x.created_at)}</div><p>{x.issue}</p>{x.received_on && <div className="hint">Laptop received: {x.received_on}</div>}{x.repair_charges != null && <div className="hint"><b>Charges (admin only):</b> {rupees(x.repair_charges)}</div>}{x.issue_found && <div className="hint"><b>Issue found:</b> {x.issue_found}</div>}{x.tracking_no && <div className="hint">Return shipment: {x.courier} {x.tracking_no}</div>}{x.admin_note && <div className="hint">Note: {x.admin_note}</div>}
      {can('orders.write') && <div className="row">{STAGES.filter(([s]) => s !== x.status).map(([s, l]) => <button key={s} className="btn sm" onClick={() => open({ kind: 'war', x, status: s })}>{stageLabel(x.kind, s, l)}</button>)}</div>}
    </div>)}</>)}
    {nc && <Modal title={tab === 'rep' ? 'New replacement claim' : 'New warranty claim'} onClose={() => setNc(false)} footer={<><button className="btn" onClick={() => setNc(false)}>Cancel</button><button className="btn pri" disabled={ncS.trim().length < 3 || ncI.trim().length < 3} onClick={addClaim}>Create</button></>}><Field label="Laptop serial number" hint="Customer details are filled from the sale."><input value={ncS} onChange={(e) => setNcS(e.target.value)} autoFocus /></Field><Field label="Customer name" hint="Leave blank to use the name from the sale."><input value={ncN} onChange={(e) => setNcN(e.target.value)} maxLength={160} /></Field><Field label="Laptop received on"><input type="date" value={ncD} onChange={(e) => setNcD(e.target.value)} /></Field><Field label="Charges (₹) — admin only"><input type="number" min="0" value={ncC} onChange={(e) => setNcC(e.target.value)} /></Field><Field label="Problem reported"><textarea rows={3} value={ncI} onChange={(e) => setNcI(e.target.value)} maxLength={1000} /></Field></Modal>}
    {dlg && <Modal title={dlg.refund ? 'Mark refunded' : 'Set status: ' + dlg.status.replace('_', ' ')} onClose={() => setDlg(null)} footer={<><button className="btn" onClick={() => setDlg(null)}>Cancel</button><button className="btn pri" onClick={save}>Save</button></>}>
      {dlg.refund && <Field label="Refund amount (₹)"><input type="number" min="0" value={amt} onChange={(e) => setAmt(e.target.value)} autoFocus /></Field>}
      {dlg.refund && <Field label="Item condition" hint="Passed QC puts it back in sellable stock."><select value={restock ? '1' : '0'} onChange={(e) => setRestock(e.target.value === '1')}><option value="1">Passed QC: back in stock</option><option value="0">Failed: mark defective</option></select></Field>}
      {dlg.kind === 'war' && dlg.status === 'issue_found' && <Field label="Issue found (shown to customer)"><textarea rows={3} value={issueF} onChange={(e) => setIssueF(e.target.value)} maxLength={1000} autoFocus /></Field>}
      {dlg.kind === 'war' && dlg.status === 'shipped_back' && <><Field label="Courier"><input value={courier} onChange={(e) => setCourier(e.target.value)} maxLength={80} /></Field><Field label="Tracking number"><input value={trk} onChange={(e) => setTrk(e.target.value)} maxLength={80} /></Field></>}
      {dlg.kind === 'war' && <Field label="Charges (₹) — admin only, not shown to customer"><input type="number" min="0" value={chg} onChange={(e) => setChg(e.target.value)} /></Field>}
      <Field label="Note to customer (optional)"><textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} autoFocus={!dlg.refund && dlg.status !== 'issue_found'} /></Field>
    </Modal>}</>;
}
