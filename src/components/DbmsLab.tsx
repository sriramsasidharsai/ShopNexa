import { useEffect, useState } from 'react';
import {
  Database,
  GitBranch,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  Table2,
  Zap,
} from 'lucide-react';
import { apiFetch, formatDateTime } from '../lib/api.ts';

interface ErTable {
  name: string;
  group: string;
  pk: string;
  fks: string[];
  note: string;
  columns: string[];
}

interface DbmsOverview {
  dialect: string;
  tableCounts: Array<{ table_name: string; row_count: number }>;
  indexes: Array<{ table_name: string; index_name: string; definition: string }>;
  constraints: Array<{ table_name: string; constraint_name: string; constraint_type: string }>;
  views: Array<{ view_name: string }>;
  recentTransactions: Array<{
    id: number;
    sku: string;
    transaction_type: string;
    quantity_change: number;
    previous_stock: number;
    new_stock: number;
    reference_note: string;
    created_by: string;
    created_at: string;
  }>;
  erTables: ErTable[];
  normalization: Array<{ level: string; rule: string; application: string }>;
  acid: Array<{ letter: string; title: string; summary: string }>;
  queries: Array<{ id: string; title: string; concept: string; description: string; sql: string }>;
}

interface QueryResult {
  query: { id: string; title: string; concept: string; sql: string };
  columns: string[];
  rows: Record<string, any>[];
  rowCount: number;
  executionMs: number;
  explainPlan: string[];
}

interface RollbackSimResult {
  product: { sku: string; name: string };
  steps: Array<{ step: string; detail: string }>;
  beforeStock: number;
  inTxStock: number;
  afterStock: number;
  consistent: boolean;
}

interface ConcurrencySimResult {
  product: { sku: string; name: string; liveStockUntouched: number };
  results: Array<{ session: string; outcome: string }>;
  events: Array<{ session: string; action: string; timestampMs: number }>;
}

type LabTab = 'er' | 'queries' | 'acid' | 'indexes' | 'normalization';

export function DbmsLab({ onToast }: { onToast: (msg: string, tone?: 'info' | 'success' | 'error') => void }) {
  const [overview, setOverview] = useState<DbmsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<LabTab>('er');
  const [selectedTable, setSelectedTable] = useState<string>('orders');

  const [selectedQueryId, setSelectedQueryId] = useState<string>('inner_join_catalog');
  const [queryResult, setQueryResult] = useState<QueryResult | null>(null);
  const [runningQuery, setRunningQuery] = useState(false);

  const [rollbackRes, setRollbackRes] = useState<RollbackSimResult | null>(null);
  const [runningRollback, setRunningRollback] = useState(false);

  const [concurrencyRes, setConcurrencyRes] = useState<ConcurrencySimResult | null>(null);
  const [runningConcurrency, setRunningConcurrency] = useState(false);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<DbmsOverview>('/api/admin/dbms/overview', {}, { requireAuthHeader: true });
      setOverview(data);
    } catch (err: any) {
      onToast(err?.message || 'Could not load DBMS metadata', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleRunQuery = async (id?: string) => {
    const qid = id ?? selectedQueryId;
    setSelectedQueryId(qid);
    setRunningQuery(true);
    try {
      const res = await apiFetch<QueryResult>(
        '/api/admin/dbms/run-query',
        { method: 'POST', body: JSON.stringify({ queryId: qid }) },
        { requireAuthHeader: true }
      );
      setQueryResult(res);
    } catch (err: any) {
      onToast(err?.message || 'Query execution failed', 'error');
    } finally {
      setRunningQuery(false);
    }
  };

  const handleRollbackDemo = async () => {
    setRunningRollback(true);
    try {
      const res = await apiFetch<RollbackSimResult>(
        '/api/admin/dbms/simulate-rollback',
        { method: 'POST' },
        { requireAuthHeader: true }
      );
      setRollbackRes(res);
      onToast('ACID ROLLBACK verified against live Cloud SQL', 'success');
    } catch (err: any) {
      onToast(err?.message || 'Rollback simulation failed', 'error');
    } finally {
      setRunningRollback(false);
    }
  };

  const handleConcurrencyDemo = async () => {
    setRunningConcurrency(true);
    try {
      const res = await apiFetch<ConcurrencySimResult>(
        '/api/admin/dbms/simulate-concurrency',
        { method: 'POST' },
        { requireAuthHeader: true }
      );
      setConcurrencyRes(res);
      onToast('Concurrent FOR UPDATE lock simulation complete', 'success');
    } catch (err: any) {
      onToast(err?.message || 'Concurrency simulation failed', 'error');
    } finally {
      setRunningConcurrency(false);
    }
  };

  if (loading || !overview) {
    return (
      <div className="py-20 flex flex-col items-center gap-3 text-sm text-[#64748B]">
        <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8]" />
        Inspecting live relational schema, indexes, and constraints...
      </div>
    );
  }

  const rowCountMap = new Map(overview.tableCounts.map((t) => [t.table_name, t.row_count]));
  const activeErTable = overview.erTables.find((t) => t.name === selectedTable) || overview.erTables[0];

  const ER_POSITIONS: Record<string, { x: number; y: number }> = {
    users: { x: 20, y: 20 },
    addresses: { x: 20, y: 150 },
    wishlist: { x: 20, y: 280 },
    cart: { x: 230, y: 20 },
    cart_items: { x: 230, y: 150 },
    orders: { x: 230, y: 280 },
    order_items: { x: 450, y: 280 },
    payments: { x: 450, y: 150 },
    categories: { x: 670, y: 20 },
    products: { x: 450, y: 20 },
    inventory: { x: 670, y: 150 },
    inventory_transactions: { x: 670, y: 280 },
  };

  const ER_LINKS: Array<{ from: string; to: string; label: string }> = [
    { from: 'users', to: 'addresses', label: '1:N' },
    { from: 'users', to: 'cart', label: '1:1' },
    { from: 'users', to: 'wishlist', label: '1:N' },
    { from: 'users', to: 'orders', label: '1:N' },
    { from: 'cart', to: 'cart_items', label: '1:N' },
    { from: 'products', to: 'cart_items', label: '1:N' },
    { from: 'products', to: 'wishlist', label: '1:N' },
    { from: 'categories', to: 'products', label: '1:N' },
    { from: 'products', to: 'inventory', label: '1:1' },
    { from: 'products', to: 'inventory_transactions', label: '1:N' },
    { from: 'orders', to: 'order_items', label: '1:N' },
    { from: 'orders', to: 'payments', label: '1:1' },
    { from: 'orders', to: 'inventory_transactions', label: '1:N' },
    { from: 'products', to: 'order_items', label: '1:N' },
  ];

  const tabs: Array<{ id: LabTab; label: string; icon: any }> = [
    { id: 'er', label: 'ER Diagram & Schema', icon: GitBranch },
    { id: 'queries', label: 'Live SQL Queries', icon: Play },
    { id: 'acid', label: 'ACID & Concurrency', icon: Lock },
    { id: 'indexes', label: 'Indexes & Views', icon: Zap },
    { id: 'normalization', label: '3NF Design', icon: Layers },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">DBMS Demonstration Lab</h1>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
            {overview.dialect} · {overview.tableCounts.length} tables · {overview.views.length} SQL views · {overview.indexes.length} indexes · {overview.constraints.length} integrity constraints
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="px-3.5 py-2 rounded-lg border border-[#D0D5DD] dark:border-[#334155] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#F8FAFC] dark:hover:bg-[#1F2937] w-fit whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Refresh Metadata
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#ECEFF3] dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] w-fit">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              tab === id
                ? 'bg-white dark:bg-[#1F2937] text-[#0F172A] dark:text-[#F1F5F9] shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* 1. ER DIAGRAM & TABLE STRUCTURES */}
      {tab === 'er' && (
        <div className="grid xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-5 overflow-x-auto">
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-3">
              Click any entity node to inspect primary keys, foreign key relationships, and live row count.
            </p>
            <svg viewBox="0 0 850 385" className="w-full min-w-[680px] h-auto select-none">
              <defs>
                <marker id="fk-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="#64748B" />
                </marker>
              </defs>
              {ER_LINKS.map((link, idx) => {
                const a = ER_POSITIONS[link.from];
                const b = ER_POSITIONS[link.to];
                const x1 = a.x + 80;
                const y1 = a.y + 38;
                const x2 = b.x + 80;
                const y2 = b.y + 38;
                const active = selectedTable === link.from || selectedTable === link.to;
                return (
                  <g key={idx}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={active ? '#1D4ED8' : '#CBD5E1'}
                      strokeWidth={active ? 1.8 : 1.1}
                      strokeDasharray={active ? undefined : '4 3'}
                      markerEnd="url(#fk-arrow)"
                    />
                  </g>
                );
              })}

              {overview.erTables.map((t) => {
                const pos = ER_POSITIONS[t.name] || { x: 0, y: 0 };
                const active = selectedTable === t.name;
                const rows = rowCountMap.get(t.name) ?? 0;
                return (
                  <g
                    key={t.name}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onClick={() => setSelectedTable(t.name)}
                    className="cursor-pointer"
                  >
                    <rect
                      width="160"
                      height="76"
                      rx="8"
                      className={
                        active
                          ? 'fill-[#EFF6FF] dark:fill-[#1E3A8A]/40 stroke-[#1D4ED8]'
                          : 'fill-[#F8FAFC] dark:fill-[#0B0F17] stroke-[#CBD5E1] dark:stroke-[#334155]'
                      }
                      strokeWidth={active ? 2 : 1}
                    />
                    <text x="12" y="24" className="fill-[#0F172A] dark:fill-[#F1F5F9] text-[12px] font-semibold font-mono">
                      {t.name}
                    </text>
                    <text x="12" y="42" className="fill-[#64748B] dark:fill-[#94A3B8] text-[10px]">
                      {t.group} · PK: {t.pk}
                    </text>
                    <text x="12" y="60" className="fill-[#1D4ED8] dark:fill-[#60A5FA] text-[10px] font-mono">
                      {rows} live {rows === 1 ? 'row' : 'rows'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <aside className="xl:col-span-4 bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E4E7EC] dark:border-[#1F2937]">
              <div>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{activeErTable.group} entity</p>
                <h2 className="font-mono text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{activeErTable.name}</h2>
              </div>
              <span className="font-mono text-xs text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">
                {rowCountMap.get(activeErTable.name) ?? 0} rows
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8]">{activeErTable.note}</p>

            <div>
              <h3 className="text-[11px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-2 flex items-center gap-1.5">
                <Table2 className="w-3.5 h-3.5" /> Columns &amp; Constraints
              </h3>
              <ul className="space-y-1 text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                {activeErTable.columns.map((col) => (
                  <li key={col} className="px-2.5 py-1 rounded bg-[#F8FAFC] dark:bg-[#0B0F17] border border-[#F1F5F9] dark:border-[#1F2937]">
                    {col}
                  </li>
                ))}
              </ul>
            </div>

            {activeErTable.fks.length > 0 && (
              <div>
                <h3 className="text-[11px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-2 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" /> Foreign Key Links
                </h3>
                <ul className="space-y-1 text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                  {activeErTable.fks.map((fk) => (
                    <li key={fk}>{fk}</li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* 2. LIVE SQL QUERIES */}
      {tab === 'queries' && (
        <div className="grid xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-4 space-y-2">
            {overview.queries.map((q) => {
              const active = selectedQueryId === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => handleRunQuery(q.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                    active
                      ? 'border-[#1D4ED8] bg-[#EFF6FF]/60 dark:bg-[#1E3A8A]/20'
                      : 'border-[#E4E7EC] dark:border-[#1F2937] bg-white dark:bg-[#111827] hover:border-[#94A3B8]'
                  }`}
                >
                  <p className="text-[11px] font-medium text-[#1D4ED8] dark:text-[#60A5FA]">{q.concept}</p>
                  <p className="mt-0.5 text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{q.title}</p>
                  <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8] line-clamp-2">{q.description}</p>
                </button>
              );
            })}
          </div>

          <div className="xl:col-span-8 space-y-5">
            {(() => {
              const activeQ = overview.queries.find((q) => q.id === selectedQueryId) || overview.queries[0];
              return (
                <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{activeQ.title}</h2>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{activeQ.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={runningQuery}
                      onClick={() => handleRunQuery(activeQ.id)}
                      className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      {runningQuery ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                      Run Live Query
                    </button>
                  </div>
                  <pre className="rounded-lg bg-[#0F172A] text-[#E2E8F0] p-4 text-xs font-mono overflow-x-auto leading-relaxed">
                    {activeQ.sql}
                  </pre>

                  {queryResult && queryResult.query.id === activeQ.id && (
                    <div className="space-y-4 pt-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] dark:text-[#94A3B8]">
                        <span className="font-mono tabular-nums">
                          Returned {queryResult.rowCount} rows in <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{queryResult.executionMs} ms</strong>
                        </span>
                        <span className="text-[#15803D] dark:text-[#86EFAC] font-medium">Read-only · Live Cloud SQL</span>
                      </div>

                      <div className="overflow-x-auto border border-[#E4E7EC] dark:border-[#1F2937] rounded-lg">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-[#F8FAFC] dark:bg-[#0B0F17] border-b border-[#E4E7EC] dark:border-[#1F2937]">
                            <tr>
                              {queryResult.columns.map((col) => (
                                <th key={col} className="px-3 py-2 font-mono font-medium text-[#475569] dark:text-[#94A3B8] whitespace-nowrap">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1F2937]">
                            {queryResult.rows.map((row, idx) => (
                              <tr key={idx} className="hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/40">
                                {queryResult.columns.map((col) => (
                                  <td key={col} className="px-3 py-2 font-mono tabular-nums whitespace-nowrap text-[#0F172A] dark:text-[#F1F5F9]">
                                    {row[col] === null || row[col] === undefined ? 'NULL' : String(row[col])}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div>
                        <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-2">EXPLAIN ANALYZE Query Plan</h3>
                        <pre className="rounded-lg bg-[#F8FAFC] dark:bg-[#0B0F17] border border-[#E4E7EC] dark:border-[#1F2937] p-3 text-[11px] font-mono text-[#334155] dark:text-[#94A3B8] overflow-x-auto">
                          {queryResult.explainPlan.join('\n')}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* 3. ACID & CONCURRENCY */}
      {tab === 'acid' && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {overview.acid.map((item) => (
              <div key={item.letter} className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-5 space-y-2">
                <span className="font-display text-2xl font-bold text-[#1D4ED8] dark:text-[#60A5FA]">{item.letter}</span>
                <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{item.title}</h2>
                <p className="text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">{item.summary}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Live Rollback Simulator */}
            <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Live ROLLBACK Verification</h2>
                  <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Begins a transaction, provisionally deducts 1 unit, issues <span className="font-mono">ROLLBACK</span>, and confirms stock equals the starting count.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={runningRollback}
                  onClick={handleRollbackDemo}
                  className="px-3.5 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium whitespace-nowrap shrink-0"
                >
                  {runningRollback ? 'Running...' : 'Run Rollback Test'}
                </button>
              </div>

              {rollbackRes && (
                <div className="space-y-3 pt-2 border-t border-[#E4E7EC] dark:border-[#1F2937]">
                  <p className="text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                    Target: {rollbackRes.product.sku} · {rollbackRes.product.name}
                  </p>
                  <ol className="space-y-2 text-xs">
                    {rollbackRes.steps.map((s) => (
                      <li key={s.step} className="p-2.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0B0F17] border border-[#F1F5F9] dark:border-[#1F2937]">
                        <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{s.step}</p>
                        <p className="font-mono text-[#64748B] dark:text-[#94A3B8] mt-0.5">{s.detail}</p>
                      </li>
                    ))}
                  </ol>
                  <p className={`text-xs font-semibold ${rollbackRes.consistent ? 'text-[#15803D] dark:text-[#86EFAC]' : 'text-[#B91C1C]'}`}>
                    {rollbackRes.consistent
                      ? `Atomicity Verified: Before (${rollbackRes.beforeStock}) = After (${rollbackRes.afterStock})`
                      : 'Mismatch detected'}
                  </p>
                </div>
              )}
            </div>

            {/* Live Concurrency Simulator */}
            <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Row-Level Lock Serialization</h2>
                  <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Dispatches two simultaneous buyers using <span className="font-mono">SELECT ... FOR UPDATE</span> for the final unit to prevent overselling.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={runningConcurrency}
                  onClick={handleConcurrencyDemo}
                  className="px-3.5 py-2 rounded-lg bg-[#0F172A] dark:bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium whitespace-nowrap shrink-0"
                >
                  {runningConcurrency ? 'Testing...' : 'Simulate Race'}
                </button>
              </div>

              {concurrencyRes && (
                <div className="space-y-3 pt-2 border-t border-[#E4E7EC] dark:border-[#1F2937]">
                  <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                    {concurrencyRes.results.map((r) => (
                      <div key={r.session} className="p-2.5 rounded-lg border border-[#E4E7EC] dark:border-[#1F2937]">
                        <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{r.session}</p>
                        <p className={`mt-0.5 ${r.outcome.startsWith('COMMITTED') ? 'text-[#15803D] dark:text-[#86EFAC]' : 'text-[#B45309] dark:text-[#FCD34D]'}`}>
                          {r.outcome}
                        </p>
                      </div>
                    ))}
                  </div>
                  <ul className="space-y-1.5 text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
                    {concurrencyRes.events.map((ev, idx) => (
                      <li key={idx}>
                        <span className="text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">+{ev.timestampMs}ms</span> · {ev.session}: {ev.action}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Transaction log table */}
          <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E7EC] dark:border-[#1F2937] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#1D4ED8]" />
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Recent Database Transaction Audit Log</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F8FAFC] dark:bg-[#0B0F17] text-[#64748B] dark:text-[#94A3B8] border-b border-[#E4E7EC] dark:border-[#1F2937]">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">SKU</th>
                    <th className="px-4 py-2.5 text-left font-medium">Type</th>
                    <th className="px-4 py-2.5 text-right font-medium">Delta</th>
                    <th className="px-4 py-2.5 text-right font-medium">Before → After</th>
                    <th className="px-4 py-2.5 text-left font-medium">Reference</th>
                    <th className="px-4 py-2.5 text-left font-medium">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1F2937]">
                  {overview.recentTransactions.slice(0, 12).map((tx) => (
                    <tr key={tx.id}>
                      <td className="px-4 py-2.5 font-mono text-[#0F172A] dark:text-[#F1F5F9]">{tx.sku}</td>
                      <td className="px-4 py-2.5 font-mono text-[#475569] dark:text-[#94A3B8]">{tx.transaction_type}</td>
                      <td className={`px-4 py-2.5 text-right font-mono tabular-nums font-medium ${tx.quantity_change < 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'}`}>
                        {tx.quantity_change > 0 ? `+${tx.quantity_change}` : tx.quantity_change}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#475569] dark:text-[#94A3B8]">
                        {tx.previous_stock} → {tx.new_stock}
                      </td>
                      <td className="px-4 py-2.5 text-[#334155] dark:text-[#CBD5E1]">{tx.reference_note}</td>
                      <td className="px-4 py-2.5 font-mono text-[#64748B] whitespace-nowrap">{formatDateTime(tx.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. INDEXES & VIEWS */}
      {tab === 'indexes' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-5">
            <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-3">Materialized / Relational SQL Views ({overview.views.length})</h2>
            <div className="flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs text-[#1D4ED8] dark:text-[#60A5FA]">
              {overview.views.map((v) => (
                <span key={v.view_name}>{v.view_name}</span>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E7EC] dark:border-[#1F2937]">
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">B-Tree &amp; Unique Indexes ({overview.indexes.length})</h2>
            </div>
            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-xs">
                <thead className="bg-[#F8FAFC] dark:bg-[#0B0F17] sticky top-0 border-b border-[#E4E7EC] dark:border-[#1F2937] text-[#64748B]">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">Table</th>
                    <th className="px-4 py-2.5 text-left font-medium">Index Name</th>
                    <th className="px-4 py-2.5 text-left font-medium">Definition</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1F2937]">
                  {overview.indexes.map((idx) => (
                    <tr key={idx.index_name}>
                      <td className="px-4 py-2 font-mono text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap">{idx.table_name}</td>
                      <td className="px-4 py-2 font-mono text-[#1D4ED8] dark:text-[#60A5FA] whitespace-nowrap">{idx.index_name}</td>
                      <td className="px-4 py-2 font-mono text-[#64748B] dark:text-[#94A3B8]">{idx.definition}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. NORMALIZATION */}
      {tab === 'normalization' && (
        <div className="space-y-4">
          {overview.normalization.map((stage) => (
            <div key={stage.level} className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-6 space-y-2">
              <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{stage.level}</h2>
              <p className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA]">{stage.rule}</p>
              <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">{stage.application}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
