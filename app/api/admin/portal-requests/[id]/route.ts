import { withActivity } from "@/lib/audit/withActivity";
import { NextRequest, NextResponse } from "next/server";
import { getSessionInfo, requirePermission } from "@/lib/admin/permissions";
import { sanityServer } from "@/lib/sanityServer";
import { sanityWriteClient } from "@/lib/sanity.write";
import { randomUUID as uuidv4 } from "node:crypto";
import { Resend } from "resend";
import { canManageTeamNote, teamNoteAuthorId, type TicketNote } from "@/lib/portal/ticketNotes";

export const runtime = "nodejs";

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL ?? "noreply@cel3interactive.com";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "https://cel3interactive.com";
const VALID_STATUSES = new Set(["submitted", "in_progress", "waiting_on_client", "completed", "closed"]);
type RequestDocument = {
  _id: string; _rev: string; title: string; status: string; clientEmail: string | null;
  ticketNotes: TicketNote[] | null; adminNotes: string | null; adminNotesAuthorId?: string;
};

const htmlText = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const STATUS_LABELS: Record<string, string> = {
  submitted: "Submitted",
  in_progress: "In Progress",
  waiting_on_client: "Waiting on You",
  completed: "Completed",
  closed: "Closed",
};

function formatStatus(status: string) {
  return STATUS_LABELS[status] ?? status.replaceAll("_", " ");
}

async function handleActivityPATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authErr = await requirePermission(req, "clients", "edit");
  if (authErr) return authErr;
  const authorId = teamNoteAuthorId(getSessionInfo(req));
  if (!authorId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const origin = req.headers.get("origin");
  if ((origin && origin !== new URL(req.url).origin) || req.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Same-origin request required" }, { status: 403 });

  try {
    const { id } = await params;
    if (!/^[a-zA-Z0-9._-]{1,200}$/.test(id)) return NextResponse.json({ error: "Request not found" }, { status: 404 });
    let body;
    try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid update" }, { status: 400 });
    if (("status" in body && !VALID_STATUSES.has(body.status)) || ("notifyClients" in body && typeof body.notifyClients !== "boolean")) return NextResponse.json({ error: "Invalid status update" }, { status: 400 });
    if ("noteText" in body && (typeof body.noteText !== "string" || !body.noteText.trim() || body.noteText.trim().length > 5000)) return NextResponse.json({ error: "Enter a note of 1–5000 characters" }, { status: 400 });
    const change = body.noteChange;
    if ("noteChange" in body && (!change || typeof change !== "object" || !["edit", "remove", "override-remove"].includes(change.action) || typeof change.key !== "string" || !change.key || change.key.length > 200 || typeof change.expectedText !== "string" || (change.action === "edit" && (typeof change.text !== "string" || !change.text.trim() || change.text.trim().length > 5000)) || "status" in body || "noteText" in body)) return NextResponse.json({ error: "Invalid note change" }, { status: 400 });
    if (!("status" in body) && !("noteText" in body) && !("noteChange" in body)) return NextResponse.json({ error: "No changes supplied" }, { status: 400 });
    const nextStatus: string | null = body.status ?? null;
    const newNote: TicketNote | null = body.noteText ? { _key: uuidv4(), text: body.noteText.trim(), createdAt: new Date().toISOString(), authorType: "team", authorName: "CEL3 team", authorId } : null;
    let current: RequestDocument | null = null;
    let updated: RequestDocument | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      current = await sanityServer.fetch<RequestDocument | null>(`*[_type == "clientPortalTicket" && _id == $id][0]`, { id });
      if (!current) return NextResponse.json({ error: "Request not found" }, { status: 404 });
      const now = new Date().toISOString();
      let mutation = sanityWriteClient.patch(id).ifRevisionId(current._rev).set({ updatedAt: now });
      if (nextStatus) mutation = mutation.set({ status: nextStatus });
      if (newNote) mutation = mutation.setIfMissing({ ticketNotes: [] }).append("ticketNotes", [newNote]);
      if (change) {
        const note = change.key === "legacy" ? null : (current.ticketNotes ?? []).find(note => note._key === change.key);
        const original = change.key === "legacy" ? current.adminNotes : note?.text;
        if (!original) return NextResponse.json({ error: "Note not found. Refresh this request." }, { status: 404 });
        if (change.action === "override-remove") {
          if (authorId !== "admin:owner" || note?.authorType !== "client") return NextResponse.json({ error: "Only the owner can override deletion of a client note" }, { status: 403 });
        } else {
          if (note?.authorType === "client") return NextResponse.json({ error: "Client notes require the owner's delete override" }, { status: 403 });
          if (!canManageTeamNote(note ?? { authorType: "team", authorId: current.adminNotesAuthorId }, authorId)) return NextResponse.json({ error: "Only the recorded author can edit or remove this note. Notes without a recorded author are locked." }, { status: 403 });
        }
        if (original !== change.expectedText) return NextResponse.json({ error: "This note changed since you opened it. Cancel and reopen the editor to use the latest version.", ticket: current }, { status: 409 });
        if (change.key === "legacy") mutation = mutation.set({ adminNotes: change.action === "remove" ? null : change.text.trim() });
        else mutation = mutation.set({ ticketNotes: change.action !== "edit"
          ? (current.ticketNotes ?? []).filter(note => note._key !== change.key)
          : (current.ticketNotes ?? []).map(note => note._key === change.key ? { ...note, text: change.text.trim(), editedAt: now } : note) });
      }
      if (nextStatus === current.status && !newNote && !change) return NextResponse.json(current);
      try { updated = await mutation.commit() as RequestDocument; break; }
      catch (error) {
        const conflict = error as { statusCode?: number; code?: string };
        if (conflict.statusCode === 409 || conflict.code === "40001") continue;
        throw error;
      }
    }
    if (!updated || !current) return NextResponse.json({ error: "This request changed while saving. Please try again." }, { status: 409 });

    let emailWarning: string | undefined;
    if (nextStatus && body.notifyClients !== false && current.status !== nextStatus && current.clientEmail) {
      const notes = [...(updated.ticketNotes ?? [])].reverse();
      const legacyNote = updated.adminNotes || null;

      const notesHtml = notes.length || legacyNote
        ? `
          <div style="margin-top:16px">
            <p style="margin:0 0 8px;color:#888;font-size:12px;text-transform:uppercase;letter-spacing:.04em">Notes and Replies</p>
            ${legacyNote ? `<div style="padding:10px 12px;margin-bottom:8px;background:#f6f7f9;border-radius:8px;font-size:13px;white-space:pre-wrap">${htmlText(legacyNote)}</div>` : ""}
            ${notes.map((note) => `<div style="padding:10px 12px;margin-bottom:8px;background:#f6f7f9;border-radius:8px;font-size:13px;white-space:pre-wrap"><strong>${note.authorType === "client" ? "Client reply" : "CEL3 team"}</strong>\n${htmlText(note.text)}</div>`).join("")}
          </div>
        `
        : "";
      const notesText = notes.length || legacyNote
        ? `\n\nNotes and replies:\n${legacyNote ? `- CEL3 team: ${legacyNote}\n` : ""}${notes.map((note) => `- ${note.authorType === "client" ? "Client reply" : "CEL3 team"}: ${note.text}`).join("\n")}`
        : "";

      try {
      const result = await resend.emails.send({
        from: FROM_EMAIL,
        to: [current.clientEmail],
        subject: `Update on your request: ${current.title}`,
        html: `
          <div style="font-family:sans-serif;max-width:540px;margin:0 auto">
            <h2 style="margin:0 0 8px;font-size:18px">Your request status changed</h2>
            <p style="margin:0 0 16px;color:#555;font-size:14px">
              <strong>${htmlText(current.title)}</strong> is now <strong>${htmlText(formatStatus(nextStatus))}</strong>.
            </p>
            ${notesHtml}
            <a href="${APP_URL}/portal/requests"
               style="display:inline-block;margin-top:20px;padding:10px 20px;background:#0ea5e9;color:#fff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600">
              View Request
            </a>
          </div>
        `,
        text: `Your request "${current.title}" is now ${formatStatus(nextStatus)}.${notesText}`,
      });
      if (result.error) throw new Error(result.error.message);
      } catch (error) {
        console.error("PORTAL_REQUEST_STATUS_EMAIL_ERR:", error);
        emailWarning = "Status saved, but the client email could not be sent.";
      }
    }

    return NextResponse.json({ ...updated, ...(emailWarning ? { emailWarning } : {}) });
  } catch (err) {
    console.error("ADMIN_PORTAL_REQUEST_PATCH_ERR:", err);
    return NextResponse.json({ error: "Failed to update request" }, { status: 500 });
  }
}

export const PATCH = withActivity("/api/admin/portal-requests/[id]", "PATCH", handleActivityPATCH);
