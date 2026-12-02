"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const reasons = ["Damaged", "Wrong Item", "Size Issue", "Not As Described", "Changed Mind"];
const statusClass = { Open: "open", "In Review": "review", Approved: "approved", Rejected: "rejected", Completed: "completed" };
const fields = [["customer_name", "Customer name", "text"], ["customer_email", "Customer email", "email"], ["order_number", "Order number", "text"], ["item_identifier", "Item identifier", "text"], ["item_name", "Item name", "text"], ["quantity", "Quantity", "number"]];
const dateTime = (value) => new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

async function api(url, options) {
  const response = await fetch(url, options);
  let json;
  try { json = await response.json(); } catch { throw new Error("The server returned an unexpected response."); }
  if (!response.ok) throw new Error(json.error?.message || "Something went wrong. Please try again.");
  return json.data;
}

export default function RequestDetail({ id }) {
  const router = useRouter();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState({});
  const [approving, setApproving] = useState(false);
  const [resolution, setResolution] = useState("");
  const [refund, setRefund] = useState("");
  const [note, setNote] = useState("");
  const url = `/api/requests/${encodeURIComponent(id)}`;

  const load = useCallback(async (signal) => {
    const data = await api(url, { signal, cache: "no-store" });
    setRecord(data);
    return data;
  }, [url]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).catch((error) => { if (error.name !== "AbortError") setLoadError(error.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [load]);

  async function change(path, method, body, message, after) {
    setBusy(true); setActionError(""); setNotice("");
    try {
      await api(path, { method, ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
      if (after === "removed") { router.push("/"); router.refresh(); return; }
      setEditing(false); setApproving(false); setResolution(""); setRefund("");
      if (after === "note") setNote("");
      try { await load(); } catch {
        setLoadError("The action succeeded, but the request could not be refreshed. Please try again.");
        return;
      }
      setNotice(message);
    } catch (error) {
      setActionError(error.message);
      // A concurrent agent may have changed the request; refresh its legal actions.
      try {
        const latest = await load();
        if (!["Open", "In Review"].includes(latest.status)) setEditing(false);
        if (latest.status !== "In Review") setApproving(false);
      } catch { /* Preserve the original server error. */ }
    } finally { setBusy(false); }
  }

  function beginEditing() {
    setEdit(Object.fromEntries([...fields.map(([key]) => [key, record[key]]), ["reason", record.reason]]));
    setActionError(""); setNotice(""); setEditing(true);
  }
  function saveEdit(event) {
    event.preventDefault();
    change(url, "PATCH", { ...edit, quantity: Number(edit.quantity) }, "Request details updated.");
  }
  function submitApproval(event) {
    event.preventDefault();
    const body = { status: "Approved", resolution };
    if (resolution === "Refund") body.refund_amount = refund;
    change(`${url}/status`, "PATCH", body, "Request approved.");
  }

  return <div className="detail-shell">
    <header className="detail-topbar"><Link className="detail-brand" href="/">return<span>desk</span></Link><span>Support workspace</span></header>
    <main className="detail-main">
      <Link className="back-link" href="/">← Back to requests</Link>
      {loading ? <div className="detail-state" role="status">Loading request…</div> : loadError ? <div className="detail-state" role="alert"><strong>Couldn’t load request</strong><p>{loadError}</p><button className="secondary-button" onClick={() => { setLoadError(""); setLoading(true); load().catch((error) => setLoadError(error.message)).finally(() => setLoading(false)); }}>Try again</button></div> : record && <>
        <div className="detail-heading"><div><div className="eyebrow">RETURN REQUEST</div><div className="detail-title"><h1>{record.reference}</h1><span className={`status status-${statusClass[record.status]}`}>{record.status}</span></div><p>Created {dateTime(record.created_at)}</p></div>
          {["Open", "In Review"].includes(record.status) && !editing && <button className="secondary-button" disabled={busy} onClick={beginEditing}>Edit details</button>}
        </div>
        {notice && <div className="notice" role="status">{notice}</div>}
        {actionError && <div className="error-message detail-alert" role="alert">{actionError}</div>}
        <div className="detail-grid"><div className="detail-primary">
          <section className="detail-card"><div className="detail-card-heading"><div><h2>Request details</h2><p>Customer and order information</p></div></div>
            {editing ? <form className="detail-card-content" onSubmit={saveEdit}><div className="form-grid detail-form-grid">{fields.map(([key, label, type]) => <label className="field" key={key}><span>{label}</span><input type={type} required maxLength={type === "number" ? undefined : 255} min={type === "number" ? 1 : undefined} max={type === "number" ? 2147483647 : undefined} step={type === "number" ? 1 : undefined} value={edit[key]} onChange={(event) => setEdit({ ...edit, [key]: event.target.value })}/></label>)}<label className="field"><span>Return reason</span><select required value={edit.reason} onChange={(event) => setEdit({ ...edit, reason: event.target.value })}>{reasons.map((value) => <option key={value}>{value}</option>)}</select></label></div><div className="detail-actions"><button type="button" className="secondary-button" disabled={busy} onClick={() => setEditing(false)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div></form> : <dl className="detail-values">{[["Customer", record.customer_name], ["Email", record.customer_email], ["Order", record.order_number], ["Item identifier", record.item_identifier], ["Item", record.item_name], ["Quantity", record.quantity], ["Reason", record.reason], ...(record.resolution ? [["Resolution", record.resolution]] : []), ...(record.refund_amount != null ? [["Refund amount", record.refund_amount]] : [])].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
          </section>
          <section className="detail-card"><div className="detail-card-heading"><div><h2>Notes</h2><p>Notes stay on the request and cannot be edited or deleted.</p></div></div><div className="detail-card-content">
            {record.notes.length ? <ol className="note-list">{record.notes.map((item) => <li key={item.id}><span className="note-time">{dateTime(item.created_at)}</span><p>{item.body}</p></li>)}</ol> : <p className="detail-muted">No notes yet. Add a note to keep a record of your work.</p>}
            <form onSubmit={(event) => { event.preventDefault(); change(`${url}/notes`, "POST", { body: note }, "Note added.", "note"); }}><label className="field note-field"><span>Add a note</span><textarea required maxLength={10000} rows={3} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Write a note about this request"/></label><div className="detail-actions"><button className="primary-button" disabled={busy || !note.trim()}>{busy ? "Working…" : "Add note"}</button></div></form>
          </div></section>
        </div><aside className="detail-side"><section className="detail-card"><div className="detail-card-heading"><div><h2>Request actions</h2><p>Available for the current status.</p></div></div><div className="detail-card-content action-stack">
          {record.status === "Open" && <button className="primary-button" disabled={busy} onClick={() => change(`${url}/status`, "PATCH", { status: "In Review" }, "Request moved to review.")}>Start review</button>}
          {record.status === "In Review" && <><button className="primary-button" disabled={busy || approving} onClick={() => { setApproving(true); setActionError(""); }}>Approve request</button><button className="secondary-button" disabled={busy} onClick={() => change(`${url}/status`, "PATCH", { status: "Rejected" }, "Request rejected.")}>Reject request</button></>}
          {record.status === "Approved" && <button className="primary-button" disabled={busy} onClick={() => change(`${url}/status`, "PATCH", { status: "Completed" }, "Request completed.")}>Mark completed</button>}
          {["Rejected", "Completed"].includes(record.status) && <p className="detail-muted">This request is in a final state.</p>}
          {approving && record.status === "In Review" && <form className="approval-form" onSubmit={submitApproval}><label className="field"><span>Resolution</span><select required value={resolution} onChange={(event) => { setResolution(event.target.value); setRefund(""); }}><option value="">Select a resolution</option><option>Refund</option><option>Replacement</option><option>Store Credit</option></select></label>{resolution === "Refund" && <label className="field"><span>Refund amount</span><input type="number" required min="0.01" max="9999999999.99" step="0.01" value={refund} onChange={(event) => setRefund(event.target.value)} placeholder="0.00"/></label>}<div className="detail-actions"><button type="button" className="secondary-button" disabled={busy} onClick={() => setApproving(false)}>Cancel</button><button className="primary-button" disabled={busy}>Confirm approval</button></div></form>}
          {["Open", "Rejected"].includes(record.status) && <div className="remove-section"><p>Remove this request from the desk. Its record will be retained.</p><button className="danger-button" disabled={busy} onClick={() => { if (window.confirm("Remove this request from the desk? Its record will be retained.")) change(url, "DELETE", undefined, "", "removed"); }}>Remove request</button></div>}
        </div></section></aside></div>
      </>}
    </main>
  </div>;
}
