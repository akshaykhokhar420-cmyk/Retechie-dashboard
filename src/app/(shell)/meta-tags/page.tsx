'use client';
import { useMemo, useState } from 'react';
import { get, put } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import { PageHead, Alert, Badge, useLoad, Loading } from '@/components/ui';

type Row = { type: string; key: string; name: string; status: string; path: string | null; title: string; description: string; autoTitle: string; autoDescription: string };
const GROUPS: [string, string][] = [['all', 'All'], ['page', 'Pages'], ['collection', 'Collections & landing pages'], ['category', 'Categories'], ['policy', 'Policies']];
const rk = (r: Row) => r.type + ':' + r.key;
const bar = (n: number, lo: number, hi: number) => { const c = !n ? '#9aa0a6' : n > hi ? '#d6453a' : n < lo ? '#d98b0b' : '#1c9a4f'; return <small style={{ color: c, fontWeight: 600 }}>{n}/{hi}</small>; };

export default function MetaTagsPage() {
  const { can } = useAuth(); const toast = useToast();
  const l = useLoad(() => get<Row[]>('/seo/meta-all'), []);
  const [edits, setEdits] = useState<Record<string, { title: string; description: string }>>({});
  const [g, setG] = useState('all'); const [q, setQ] = useState(''); const [busy, setBusy] = useState(false);
  const rows = useMemo(() => (l.data ?? []).filter((r) => (g === 'all' || r.type === g) && (!q || (r.name + r.key + (r.path ?? '')).toLowerCase().includes(q.toLowerCase()))), [l.data, g, q]);
  const val = (r: Row) => edits[rk(r)] ?? { title: r.title, description: r.description };
  const set = (r: Row, f: 'title' | 'description', v: string) => setEdits((e) => ({ ...e, [rk(r)]: { ...val(r), [f]: v } }));
  const dirty = Object.keys(edits).length;
  const save = async () => {
    const items = (l.data ?? []).filter((r) => edits[rk(r)]).map((r) => ({ type: r.type, key: r.key, ...edits[rk(r)] }));
    if (!items.length) return; setBusy(true);
    try { await put('/seo/meta-all', { items }); toast.ok(`${items.length} saved`); setEdits({}); l.reload(); } catch (e) { toast.err(e); } finally { setBusy(false); }
  };
  const canW = can('seo.write');
  return <>
    <PageHead title="Meta titles & descriptions" sub="Edit the Google title and description of every page in one place. Leave a field blank to use the automatic text." />
    <Alert kind="info">Titles: aim for 30–60 characters. Descriptions: 70–160. Products have their own meta fields on each product's edit page. Changes go live within a minute or two.</Alert>
    <div className="row" style={{ gap: 8, margin: '12px 0', flexWrap: 'wrap' }}>
      {GROUPS.map(([k, n]) => <button key={k} className={'btn sm' + (g === k ? ' pri' : '')} onClick={() => setG(k)}>{n}</button>)}
      <input style={{ maxWidth: 260 }} placeholder="Search page or URL…" value={q} onChange={(e) => setQ(e.target.value)} />
    </div>
    {!l.data ? <Loading error={l.error} /> : <div className="card tw"><table><thead><tr><th style={{ width: 200 }}>Page</th><th>Meta title</th><th>Meta description</th></tr></thead><tbody>
      {rows.map((r) => { const v = val(r); const ch = !!edits[rk(r)];
        return <tr key={rk(r)} style={ch ? { background: '#fffbea' } : undefined}>
          <td><b>{r.name}</b><div className="hint">{r.path ?? '/' + r.key}</div><div style={{ marginTop: 4 }}>{r.status !== 'published' && <Badge>Draft</Badge>}{!v.title && !v.description && <Badge>Automatic</Badge>}</div></td>
          <td style={{ minWidth: 260 }}><input disabled={!canW} value={v.title} placeholder={r.autoTitle} onChange={(e) => set(r, 'title', e.target.value)} />{bar((v.title || r.autoTitle).length, 30, 60)}</td>
          <td style={{ minWidth: 340 }}><textarea disabled={!canW} rows={3} value={v.description} placeholder={r.autoDescription} onChange={(e) => set(r, 'description', e.target.value)} />{bar((v.description || r.autoDescription).length, 70, 160)}</td></tr>; })}
    </tbody></table></div>}
    {canW && <div className="sticky-bar"><button className="btn pri" disabled={!dirty || busy} onClick={save}>{busy ? 'Saving…' : dirty ? `Save ${dirty} change${dirty > 1 ? 's' : ''}` : 'No changes'}</button></div>}
  </>;
}
