"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const statuses = ["Open", "In Review", "Approved", "Rejected", "Completed"];
const reasons = ["Damaged", "Wrong Item", "Size Issue", "Not As Described", "Changed Mind"];
const blankForm = { customer_name: "", customer_email: "", order_number: "", item_identifier: "", item_name: "", quantity: "1", reason: "" };
const statusClass = { Open: "open", "In Review": "review", Approved: "approved", Rejected: "rejected", Completed: "completed" };

function Icon({ name, size = 20 }) {
  const icons = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    box: <><path d="m3 7 9-4 9 4v10l-9 4-9-4z"/><path d="m3 7 9 4 9-4M12 11v10"/></>,
    chevron: <path d="m9 18 6-6-6-6"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>;
}

async function api(url, options) {
  const response = await fetch(url, options);
  let json;
  try { json = await response.json(); } catch { throw new Error("The server returned an unexpected response."); }
  if (!response.ok) throw new Error(json.error?.message || "Something went wrong. Please try again.");
  return json.data;
}

export default function Desk() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [reason, setReason] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [list, setList] = useState({ items: [], total: 0, pageSize: 10 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(blankForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), pageSize: "10", sort });
    if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
    if (status) params.set("status", status);
    if (reason) params.set("reason", reason);
    setLoading(true); setError("");
    api(`/api/requests?${params}`, { signal: controller.signal })
      .then(setList)
      .catch((err) => { if (err.name !== "AbortError") setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [debouncedSearch, status, reason, sort, page, refresh]);

  async function createRequest(event) {
    event.preventDefault(); setSaving(true); setFormError("");
    try {
      const created = await api("/api/requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, quantity: Number(form.quantity) }) });
      setForm(blankForm); setShowForm(false); setSearch(""); setDebouncedSearch(""); setStatus(""); setReason(""); setSort("newest"); setPage(1);
      setNotice(`Request ${created.reference} created successfully.`); setRefresh((value) => value + 1);
    } catch (err) { setFormError(err.message); }
    finally { setSaving(false); }
  }

  const pages = Math.max(1, Math.ceil(list.total / list.pageSize));
  const hasFilters = Boolean(search || status || reason);
  function clearFilters() { setSearch(""); setDebouncedSearch(""); setStatus(""); setReason(""); setPage(1); }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark"><Icon name="box" size={19}/></span><span>return<span className="brand-accent">desk</span><small>WORKSPACE</small></span></div>
        <div className="nav-label">WORKSPACE</div>
        <div className="nav-active"><Icon name="grid" size={18}/> <span>Requests</span></div>
        <div className="sidebar-bottom"><span className="side-avatar">RD</span><span><strong>Returns desk</strong><small>Support workspace</small></span></div>
      </aside>
      <div className="workspace">
        <header className="topbar"><span>Workspace <span className="crumb-divider">/</span> <strong>Requests</strong></span><span className="topbar-right"><span className="online-dot"/> Support workspace</span></header>
        <main className="main-content">
          <div className="eyebrow">RETURNS MANAGEMENT <span> / </span> REQUESTS</div>
          <div className="page-heading"><div><h1>Return requests</h1><p>Keep track of every return, all in one place.</p></div><button className="primary-button" onClick={() => { setShowForm(true); setNotice(""); }}><Icon name="plus" size={18}/> New request</button></div>
          {notice && <div className="notice" role="status">{notice}</div>}
          {showForm && <section className="form-card" aria-labelledby="create-title">
            <div className="form-heading"><div><h2 id="create-title">New return request</h2><p>Enter the customer, order and item details.</p></div><button className="text-button" type="button" onClick={() => { setShowForm(false); setFormError(""); }} disabled={saving}>Cancel</button></div>
            <form onSubmit={createRequest}>
              <div className="form-grid">{[
                ["customer_name", "Customer name", "text", "e.g. Alex Morgan"], ["customer_email", "Customer email", "email", "alex@example.com"],
                ["order_number", "Order number", "text", "e.g. ORD-1042"], ["item_identifier", "Item identifier", "text", "e.g. SKU-001"],
                ["item_name", "Item name", "text", "e.g. Cotton shirt"], ["quantity", "Quantity", "number", "1"],
              ].map(([key, label, type, placeholder]) => <label className="field" key={key}><span>{label}</span><input type={type} required maxLength={type === "number" ? undefined : 255} min={type === "number" ? 1 : undefined} max={type === "number" ? 2147483647 : undefined} step={type === "number" ? 1 : undefined} placeholder={placeholder} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })}/></label>)}
                <label className="field"><span>Return reason</span><select required value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })}><option value="">Select a reason</option>{reasons.map((value) => <option key={value}>{value}</option>)}</select></label>
              </div>
              {formError && <p className="error-message" role="alert">{formError}</p>}
              <div className="form-actions"><span>The request reference is generated automatically.</span><button className="primary-button" disabled={saving}>{saving ? "Creating…" : "Create request"}</button></div>
            </form>
          </section>}
          <section className="desk-card" aria-labelledby="requests-title">
            <div className="card-heading"><div><div className="title-line"><h2 id="requests-title">All requests</h2>{!loading && !error && <span className="count-pill">{list.total}</span>}</div><p>A complete view of your returns desk.</p></div><span className="card-icon"><Icon name="box" size={19}/></span></div>
            <div className="toolbar">
              <label className="search-box"><Icon name="search" size={18}/><span className="sr-only">Search customer, order or reference</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search customer, order or reference"/></label>
              <div className="filters">
                <label><span className="sr-only">Filter by status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All statuses</option>{statuses.map((value) => <option key={value}>{value}</option>)}</select></label>
                <label><span className="sr-only">Filter by reason</span><select value={reason} onChange={(event) => { setReason(event.target.value); setPage(1); }}><option value="">All reasons</option>{reasons.map((value) => <option key={value}>{value}</option>)}</select></label>
                <label><span className="sr-only">Sort requests</span><select value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="customer">Customer A–Z</option><option value="reference">Reference A–Z</option></select></label>
              </div>
            </div>
            {error ? <div className="empty-state" role="alert"><strong>Couldn’t load requests</strong><p>{error}</p><button className="secondary-button" onClick={() => setRefresh((value) => value + 1)}>Try again</button></div> : loading ? <div className="empty-state" role="status"><span className="spinner"/> <strong>Loading requests…</strong></div> : list.items.length === 0 ? <div className="empty-state"><span className="empty-icon"><Icon name="box" size={25}/></span><strong>{hasFilters ? "No matching requests" : "No requests yet"}</strong><p>{hasFilters ? "Try adjusting your search or filters." : "New return requests will appear here once you create them."}</p>{hasFilters && <button className="secondary-button" onClick={clearFilters}>Clear filters</button>}</div> : <>
              <div className="table-wrap"><table><thead><tr><th>REFERENCE</th><th>CUSTOMER</th><th>ORDER / ITEM</th><th>REASON</th><th>STATUS</th><th>DATE</th></tr></thead><tbody>{list.items.map((item) => <tr key={item.id}><td><Link className="reference request-link" href={`/requests/${item.id}`}>{item.reference}</Link></td><td><strong>{item.customer_name}</strong><span className="subtext">{item.customer_email}</span></td><td><strong>{item.order_number}</strong><span className="subtext">{item.item_name} · Qty {item.quantity}</span></td><td>{item.reason}</td><td><span className={`status status-${statusClass[item.status]}`}>{item.status}</span></td><td className="date">{new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(item.created_at))}</td></tr>)}</tbody></table></div>
              <div className="mobile-list">{list.items.map((item) => <article className="mobile-row" key={item.id}><div className="mobile-row-head"><Link className="reference request-link" href={`/requests/${item.id}`}>{item.reference}</Link><span className={`status status-${statusClass[item.status]}`}>{item.status}</span></div><strong>{item.customer_name}</strong><span className="subtext">{item.order_number} · {item.item_name} · Qty {item.quantity}</span><div className="mobile-meta"><span>{item.reason}</span><span>{new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(item.created_at))}</span></div></article>)}</div>
            </>}
            {!loading && !error && list.total > 0 && <div className="pagination"><span>Showing {Math.min((page - 1) * list.pageSize + 1, list.total)}–{Math.min(page * list.pageSize, list.total)} of {list.total} requests</span><div><button className="page-button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span className="page-number">{page} / {pages}</span><button className="page-button" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next <Icon name="chevron" size={14}/></button></div></div>}
          </section>
          <div className="page-footer"><span>RETURN DESK <span className="footer-dot">·</span> SUPPORT WORKSPACE</span><span>Made for better returns</span></div>
        </main>
      </div>
    </div>
  );
}
