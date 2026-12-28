"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { LEGACY_NOTE_KEY, REQUEST_REPLY_MAX_LENGTH, canManageTeamNote, mergeRequestUpdates, replyPreview, type TicketNote } from "@/lib/portal/ticketNotes";

type TicketAttachment = { _key?: string; name: string; webViewLink?: string | null };
type AdminPortalTicket = {
  _id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  projectName: string | null;
  clientEmail: string | null;
  createdAt: string;
  updatedAt: string;
  adminNotes: string | null;
  adminNotesAuthorId?: string;
  ticketNotes?: TicketNote[];
  attachments?: TicketAttachment[];
};

const STATUS_OPTIONS = [
  { value: "submitted", label: "Submitted" },
  { value: "in_progress", label: "In Progress" },
  { value: "waiting_on_client", label: "Waiting on Client" },
  { value: "completed", label: "Completed" },
  { value: "closed", label: "Closed" },
];

const STATUS_STYLES: Record<string, string> = {
  submitted: "bg-sky-500/15 text-sky-300",
  in_progress: "bg-amber-500/15 text-amber-300",
  waiting_on_client: "bg-violet-500/15 text-violet-300",
  completed: "bg-emerald-500/15 text-emerald-300",
  closed: "bg-white/10 text-white/45",
};

const PRIORITY_DOT: Record<string, string> = {
  urgent: "bg-red-400",
  high: "bg-orange-400",
  medium: "bg-amber-400",
  low: "bg-white/30",
};

export default function AdminPortalRequestsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-white/35">Loading requests...</div>}>
      <AdminPortalRequestsContent />
    </Suspense>
  );
}

function AdminPortalRequestsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedId = searchParams.get("requestId") ?? searchParams.get("id");
  const [tickets, setTickets] = useState<AdminPortalTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [error, setError] = useState("");
  const [viewerAuthorId, setViewerAuthorId] = useState<string | null>(null);
  const [bulkMode, setBulkMode] = useState(false);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState("");
  const [notifyClients, setNotifyClients] = useState(true);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMessage, setBulkMessage] = useState("");
  const selectedRequests = tickets.filter(ticket => checkedIds.includes(ticket._id));
  const allChecked = tickets.length > 0 && selectedRequests.length === tickets.length;

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/admin/portal-requests");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load requests");
        if (!active) return;
        const list: AdminPortalTicket[] = data.tickets ?? [];
        setTickets(previous => mergeRequestUpdates(previous, list));
        setViewerAuthorId(data.noteAuthorId ?? null);
        setSelectedId(previous => previous ?? list[0]?._id ?? null);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load requests");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/admin/portal-requests", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (active) setTickets(previous => mergeRequestUpdates(previous, data.tickets ?? []));
        if (active) setViewerAuthorId(data.noteAuthorId ?? null);
      } catch { /* Preserve the current view and note draft while offline. */ }
    };
    const timer = window.setInterval(refresh, 20000);
    window.addEventListener("focus", refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);

  const requestedExists = tickets.some(ticket => ticket._id === requestedId);
  useEffect(() => {
    if (!requestedId) return;
    if (!requestedExists) return;
    const timer = window.setTimeout(() => { setSelectedId(requestedId); setMobileDetailOpen(true); }, 0);
    return () => window.clearTimeout(timer);
  }, [requestedId, requestedExists]);

  function toggleChecked(id: string) {
    setCheckedIds(previous => previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id]);
    setBulkMessage("");
  }

  async function applyBulkStatus() {
    if (bulkBusy || !bulkStatus || !selectedRequests.length) return;
    const targets = [...selectedRequests];
    setBulkBusy(true);
    setConfirmBulk(false);
    setBulkMessage(`Updating ${targets.length} requests…`);
    const failures: string[] = [];
    let succeeded = 0;
    let emailWarnings = 0;
    for (let index = 0; index < targets.length; index += 3) {
      await Promise.all(targets.slice(index, index + 3).map(async ticket => {
        try {
          const res = await fetch(`/api/admin/portal-requests/${encodeURIComponent(ticket._id)}`, {
            method: "PATCH", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: bulkStatus, notifyClients }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Update failed");
          handleTicketUpdate(data);
          succeeded++;
          if (data.emailWarning) emailWarnings++;
        } catch { failures.push(ticket._id); }
      }));
    }
    setCheckedIds(failures);
    setBulkBusy(false);
    setBulkMessage(`${succeeded} of ${targets.length} requests saved.${failures.length ? ` ${failures.length} failed and remain selected. Try again to retry them.` : ""}${emailWarnings ? ` Client email could not be sent for ${emailWarnings} requests.` : ""}`);
  }

  function handleTicketUpdate(updated: AdminPortalTicket) {
    setTickets(previous => previous.map(ticket => ticket._id === updated._id ? mergeRequestUpdates([ticket], [updated])[0] : ticket));
  }

  const selected = tickets.find((t) => t._id === selectedId) ?? null;

  function selectTicket(id: string) {
    setSelectedId(id);
    setMobileDetailOpen(true);

    const params = new URLSearchParams(searchParams.toString());
    params.set("requestId", id);
    router.replace(`/admin/portal-requests?${params.toString()}`, { scroll: false });
  }

  function returnToList() {
    setMobileDetailOpen(false);

    const params = new URLSearchParams(searchParams.toString());
    params.delete("requestId");
    params.delete("id");
    const query = params.toString();
    router.replace(query ? `/admin/portal-requests?${query}` : "/admin/portal-requests", { scroll: false });
  }

  return (
    <div className="flex h-[calc(100dvh-9.75rem)] min-h-[420px] gap-0 -m-4 overflow-hidden lg:-m-8 lg:h-[calc(100dvh-4rem)] lg:min-h-[600px]">
      {/* Left list */}
      <div className={`${mobileDetailOpen ? "hidden" : "flex"} w-full shrink-0 flex-col border-white/8 lg:flex lg:w-72 lg:border-r`}>
        <div className="border-b border-white/8 px-4 py-4">
          <h1 className="text-base font-semibold text-white">Client Requests</h1>
          <p className="mt-0.5 text-xs text-white/35">{tickets.length} total</p>
          <button type="button" disabled={bulkBusy} aria-expanded={bulkMode} onClick={() => { setBulkMode(value => !value); setCheckedIds([]); setConfirmBulk(false); setBulkMessage(""); }} className="mt-3 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-sky-300 disabled:opacity-40">{bulkMode ? "Done" : "Bulk edit"}</button>
        </div>

        {bulkMode && <div className="shrink-0 space-y-3 border-b border-white/10 bg-sky-500/5 p-3">
          <label className="flex items-center gap-2 text-xs text-white/75"><input type="checkbox" checked={allChecked} disabled={bulkBusy || !tickets.length} onChange={() => { setCheckedIds(allChecked ? [] : tickets.map(ticket => ticket._id)); setBulkMessage(""); }} />Select all visible</label>
          <p className="text-xs text-white/50">{selectedRequests.length} selected</p>
          <label className="block text-xs text-white/70">New status<select aria-label="Bulk status" value={bulkStatus} disabled={bulkBusy} onChange={event => { setBulkStatus(event.target.value); setConfirmBulk(false); }} className="mt-1 w-full rounded-lg border border-white/15 bg-black p-2 text-sm text-white [color-scheme:dark]"><option value="">Choose status…</option>{STATUS_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
          <label className="flex items-center gap-2 text-xs text-white/70"><input type="checkbox" checked={notifyClients} disabled={bulkBusy} onChange={event => { setNotifyClients(event.target.checked); setConfirmBulk(false); }} />Email clients about status changes</label>
          <div className="flex flex-wrap gap-2"><button type="button" disabled={bulkBusy || !selectedRequests.length || !bulkStatus} onClick={() => setConfirmBulk(true)} className="rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-black disabled:opacity-40">{bulkBusy ? "Updating…" : "Apply status"}</button><button type="button" disabled={bulkBusy || !selectedRequests.length} onClick={() => { setCheckedIds([]); setConfirmBulk(false); }} className="px-2 py-2 text-xs text-white/65 disabled:opacity-40">Clear selection</button></div>
        </div>}
        {bulkMessage && <p role="status" className="shrink-0 p-3 text-xs text-sky-200">{bulkMessage}</p>}
        {confirmBulk && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"><div role="alertdialog" aria-modal="true" aria-labelledby="bulk-confirm-title" onKeyDown={event => {
          if (event.key === "Escape") setConfirmBulk(false);
          if (event.key === "Tab") {
            const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button");
            const first = buttons[0], last = buttons[buttons.length - 1];
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
          }
        }} className="w-full max-w-sm space-y-4 rounded-2xl border border-white/15 bg-slate-950 p-5 text-white"><h2 id="bulk-confirm-title" className="font-semibold">Change {selectedRequests.length} requests to {STATUS_OPTIONS.find(option => option.value === bulkStatus)?.label}?</h2><p className="text-sm text-white/65">{notifyClients ? "Clients with an email address will be emailed for requests whose status changes." : "No client emails will be sent."} Requests already at this status will stay unchanged.</p><div className="flex flex-wrap gap-3"><button type="button" autoFocus onClick={() => setConfirmBulk(false)} className="rounded-lg border border-white/20 px-3 py-2 text-sm">Cancel</button><button type="button" onClick={() => void applyBulkStatus()} className="rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-black">Confirm status change</button></div></div></div>}

        {error && (
          <div className="mx-3 mt-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs p-3">{error}</div>
        )}

        <div className="flex-1 overflow-y-auto py-2">
          {loading ? (
            <div className="px-4 py-6 text-xs text-white/35">Loading…</div>
          ) : tickets.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-white/30">No requests yet.</div>
          ) : (
            tickets.map((ticket) => (
              <div key={ticket._id} className="flex items-center">
                {bulkMode && <input type="checkbox" aria-label={`Select ${ticket.title}`} checked={checkedIds.includes(ticket._id)} disabled={bulkBusy} onChange={() => toggleChecked(ticket._id)} className="ml-3 shrink-0" />}
              <button
                type="button"
                onClick={() => selectTicket(ticket._id)}
                className={`min-w-0 flex-1 border-l-2 px-4 py-3 text-left transition-colors lg:py-3 ${
                  selectedId === ticket._id
                    ? "bg-white/6 border-sky-400"
                    : "border-transparent hover:bg-white/3"
                }`}
              >
                <div className="flex items-start gap-2">
                  <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${PRIORITY_DOT[ticket.priority] ?? "bg-white/30"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white/88">{ticket.title}</p>
                    <p className="mt-0.5 truncate text-xs text-white/35">{ticket.clientEmail ?? "Unknown"}</p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${STATUS_STYLES[ticket.status] ?? "bg-white/10 text-white/45"}`}>
                        {ticket.status.replaceAll("_", " ")}
                      </span>
                      <span className="text-[10px] text-white/25">
                        {new Date(ticket.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Right detail */}
      <div className={`${mobileDetailOpen ? "flex" : "hidden"} flex-1 flex-col overflow-hidden lg:flex`}>
        {selected ? (
          <RequestDetail
            key={selected._id}
            ticket={selected}
            onUpdate={handleTicketUpdate}
            onBack={returnToList}
            disabled={bulkBusy}
            viewerAuthorId={viewerAuthorId}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-white/30">
            Select a request to view details
          </div>
        )}
      </div>
    </div>
  );
}

function RequestDetail({
  ticket,
  onUpdate,
  onBack,
  disabled,
  viewerAuthorId,
}: {
  ticket: AdminPortalTicket;
  onUpdate: (updated: AdminPortalTicket) => void;
  onBack: () => void;
  disabled: boolean;
  viewerAuthorId: string | null;
}) {
  const [statusDraft, setStatus] = useState<string | null>(null);
  const status = statusDraft ?? ticket.status;
  const [noteText, setNoteText] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [noteEditor, setNoteEditor] = useState<{ key: string; action: "edit" | "remove" | "override-remove"; original: string } | null>(null);
  const [editedText, setEditedText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const busy = disabled || savingStatus || savingNote || savingEdit;

  // Build the notes list: merge legacy adminNotes (if any) as the oldest entry
  const notes: TicketNote[] = ticket.ticketNotes ?? [];
  const legacyNote = ticket.adminNotes || null;

  async function saveStatus() {
    if (status === ticket.status) return;
    setSavingStatus(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/portal-requests/${ticket._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update status");
      onUpdate(data);
      setStatus(null);
      setNotice(data.emailWarning || "Status saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setSavingStatus(false);
    }
  }

  function openNoteEditor(key: string, original: string, action: "edit" | "remove" | "override-remove") {
    setNoteEditor({ key, original, action });
    setEditedText(original);
    setError("");
    setNotice("");
  }

  async function saveNoteChange(event: React.FormEvent) {
    event.preventDefault();
    if (!noteEditor || busy) return;
    setSavingEdit(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/portal-requests/${encodeURIComponent(ticket._id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noteChange: { key: noteEditor.key, action: noteEditor.action, expectedText: noteEditor.original, ...(noteEditor.action === "edit" ? { text: editedText.trim() } : {}) } }),
      });
      const data = await res.json();
      if (!res.ok && data.ticket) onUpdate(data.ticket);
      if (!res.ok) throw new Error(data.error || "Failed to change note");
      onUpdate(data);
      setNotice(noteEditor.action === "edit" ? "Note updated." : noteEditor.action === "override-remove" ? "Client note deleted from both views." : "Note removed. Client replies have been kept.");
      setNoteEditor(null);
    } catch (error) { setError(error instanceof Error ? error.message : "Failed to change note"); }
    finally { setSavingEdit(false); }
  }

  function noteControls(key: string, text: string) {
    const note = key === LEGACY_NOTE_KEY ? { authorType: "team" as const, authorId: ticket.adminNotesAuthorId } : notes.find(note => note._key === key);
    if (!note || !canManageTeamNote(note, viewerAuthorId)) return !note?.authorId ? <p className="mt-2 text-xs text-white/35">Author not recorded · editing locked</p> : null;
    return <div className="mt-2 flex gap-3"><button type="button" disabled={busy || !!noteEditor} onClick={() => openNoteEditor(key, text, "edit")} className="text-xs text-sky-300 disabled:opacity-40">Edit note</button><button type="button" disabled={busy || !!noteEditor} onClick={() => openNoteEditor(key, text, "remove")} className="text-xs text-red-300 disabled:opacity-40">Remove note</button></div>;
  }

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSavingNote(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/portal-requests/${ticket._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noteText: noteText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add note");
      onUpdate({ ...ticket, ...data });
      setNoteText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add note");
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="shrink-0 border-b border-white/8 px-4 py-4 lg:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-start lg:justify-between">
          <div className="min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="mb-3 inline-flex items-center gap-2 rounded-lg px-0 py-1 text-sm font-medium text-white/55 transition-colors hover:text-white lg:hidden"
            >
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
              </svg>
              Client Requests
            </button>
            <h2 className="text-lg font-semibold text-white">{ticket.title}</h2>
            <p className="mt-0.5 text-xs text-white/40">
              {ticket.clientEmail ?? "Unknown client"}
              {ticket.projectName ? ` · ${ticket.projectName}` : ""}
              {` · ${new Date(ticket.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/8 px-2 py-0.5 text-xs text-white/50 capitalize">{ticket.priority}</span>
            <select
              aria-label="Request status"
              value={status}
              disabled={busy}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white outline-none focus:border-sky-500/50 [color-scheme:dark]"
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void saveStatus()}
              disabled={busy || status === ticket.status}
              className="rounded-xl bg-sky-500 px-3 py-1.5 text-sm font-semibold text-black disabled:opacity-40 hover:bg-sky-400 transition-colors"
            >
              {savingStatus ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
        {error && !noteEditor && <p role="alert" className="mt-2 text-xs text-red-400">{error}</p>}
        {notice && <p role="status" className="mt-2 text-xs text-sky-200">{notice}</p>}
      </div>

      {/* Scrollable body */}
      <div className="flex flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        {/* Description + attachments */}
        <div className="shrink-0 px-4 py-5 lg:flex-1 lg:overflow-y-auto lg:px-6">
          <p className="text-sm text-white/65 whitespace-pre-wrap leading-relaxed">{ticket.description}</p>

          {ticket.attachments?.length ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {ticket.attachments.map((a) => (
                <a
                  key={a._key ?? a.name}
                  href={a.webViewLink ?? "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-sky-300 hover:bg-white/8 transition-colors"
                >
                  {a.name}
                </a>
              ))}
            </div>
          ) : null}
        </div>

        {/* Notes panel */}
        <div className="flex min-h-[280px] w-full shrink-0 flex-col border-t border-white/8 lg:w-80 lg:border-l lg:border-t-0">
          <div className="shrink-0 border-b border-white/8 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/40">Notes &amp; Replies</p>
          </div>

          {/* Notes list */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {notes.length === 0 && !legacyNote ? (
              <p className="text-xs text-white/25 text-center py-4">No notes yet.</p>
            ) : (
              <>
                {legacyNote && (
                  <div className="rounded-xl border border-white/8 bg-white/3 p-3">
                    <p className="text-xs text-sky-300 mb-1">CEL3 team · Legacy note</p>
                    <p className="text-sm text-white/70 whitespace-pre-wrap">{legacyNote}</p>
                    {noteControls(LEGACY_NOTE_KEY, legacyNote)}
                  </div>
                )}
                {[...notes].reverse().map((note) => (
                  <div key={note._key} className="rounded-xl border border-white/8 bg-white/3 p-3">
                    <p className={`mb-1 text-xs font-medium ${note.authorType === "client" ? "text-emerald-300" : "text-sky-300"}`}>{note.authorType === "client" ? `Client · ${note.authorName || ticket.clientEmail || "Client"}` : "CEL3 team"}</p>
                    <p className="text-xs text-white/30 mb-1.5">
                      {new Date(note.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      {" · "}
                      {new Date(note.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                      {note.editedAt ? " · Edited" : ""}
                    </p>
                    {note.replyToKey && replyPreview(notes, legacyNote, note.replyToKey) && <blockquote className="mb-2 line-clamp-3 border-l-2 border-sky-400/40 pl-2 text-xs text-white/40">{replyPreview(notes, legacyNote, note.replyToKey)}</blockquote>}
                    <p className="break-words text-sm text-white/75 whitespace-pre-wrap leading-relaxed">{note.text}</p>
                    {note.authorType === "client"
                      ? viewerAuthorId === "admin:owner" && <button type="button" disabled={busy || !!noteEditor} onClick={() => openNoteEditor(note._key, note.text, "override-remove")} title="Owner override: delete this client note" className="mt-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-xs text-white/40 hover:bg-white/10 hover:text-white/70 disabled:opacity-30">Override</button>
                      : noteControls(note._key, note.text)}
                  </div>
                ))}
              </>
            )}
          </div>

          {noteEditor && <form onSubmit={saveNoteChange} className="shrink-0 space-y-2 border-t border-sky-500/30 bg-sky-500/5 p-3">
            <p className="text-sm font-medium text-white">{noteEditor.action === "edit" ? "Edit team note" : noteEditor.action === "override-remove" ? "Override: delete this client note?" : "Remove this team note?"}</p>
            {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
            {noteEditor.action === "edit" ? <label className="block text-xs text-white/65">Note text<textarea autoFocus aria-label="Edit note text" value={editedText} disabled={savingEdit} onChange={event => setEditedText(event.target.value)} maxLength={REQUEST_REPLY_MAX_LENGTH} rows={4} className="mt-1 w-full resize-y rounded-lg border border-white/15 bg-black p-2 text-sm text-white" /></label> : <><p className="line-clamp-3 whitespace-pre-wrap break-words text-xs text-white/60">{noteEditor.original}</p><p className="text-xs text-white/65">{noteEditor.action === "override-remove" ? "This deletes the client's note from both your backoffice and their portal. This cannot be undone." : "This removes the note from both apps. Client replies will be kept. This cannot be undone."}</p></>}
            <div className="flex flex-wrap gap-3"><button type="submit" disabled={savingEdit || (noteEditor.action === "edit" && (!editedText.trim() || editedText.trim() === noteEditor.original))} className={`rounded-lg px-3 py-2 text-xs font-semibold text-black disabled:opacity-40 ${noteEditor.action === "edit" ? "bg-sky-400" : "bg-red-300"}`}>{savingEdit ? "Saving…" : noteEditor.action === "edit" ? "Save note" : noteEditor.action === "override-remove" ? "Delete client note" : "Confirm remove"}</button><button type="button" disabled={savingEdit} onClick={() => { setNoteEditor(null); setError(""); }} className="text-xs text-white/65">Cancel</button></div>
          </form>}

          {/* Add note form */}
          <form onSubmit={(e) => void addNote(e)} className="shrink-0 border-t border-white/8 p-3 space-y-2">
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              rows={3}
              maxLength={REQUEST_REPLY_MAX_LENGTH}
              disabled={busy || !!noteEditor}
              placeholder="Add a progress note…"
              className="w-full resize-none rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none placeholder:text-white/20 focus:border-sky-500/50 transition-colors"
            />
            <button
              type="submit"
              disabled={busy || !!noteEditor || !noteText.trim()}
              className="w-full rounded-xl bg-white/8 py-2 text-sm font-medium text-white/70 hover:bg-white/12 hover:text-white disabled:opacity-40 transition-colors"
            >
              {savingNote ? "Adding…" : "Add note"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
