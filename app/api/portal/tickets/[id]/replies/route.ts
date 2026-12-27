import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { withActivity } from "@/lib/audit/withActivity";
import { verifyPortalSessionToken, PORTAL_COOKIE } from "@/lib/portal/auth";
import { sanityServer } from "@/lib/sanityServer";
import { sanityWriteClient } from "@/lib/sanity.write";
import { sendPushNotificationToAudience } from "@/lib/notifications/push";
import { LEGACY_NOTE_KEY, REQUEST_REPLY_MAX_LENGTH, type TicketNote } from "@/lib/portal/ticketNotes";

export const runtime = "nodejs";
type Ticket = {
  _id: string; _rev: string; title: string; description: string; status: string; priority: string;
  projectId?: string | null; projectName?: string | null; createdAt: string; updatedAt: string;
  adminNotes?: string | null; ticketNotes?: TicketNote[] | null; driveFolderId?: string | null; attachments?: unknown[];
};
function view(ticket: Ticket) {
  const { _id, title, description, status, priority, projectId, projectName, createdAt, updatedAt, adminNotes, ticketNotes, driveFolderId, attachments } = ticket;
  return { _id, title, description, status, priority, projectId, projectName, createdAt, updatedAt, adminNotes, ticketNotes, driveFolderId, attachments };
}
async function handlePOST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = verifyPortalSessionToken(req.cookies.get(PORTAL_COOKIE)?.value ?? "");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (req.headers.get("origin") !== new URL(req.url).origin || req.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Same-origin request required" }, { status: 403 });
  if (req.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return NextResponse.json({ error: "JSON request required" }, { status: 415 });
  const { id } = await params;
  if (!/^[a-zA-Z0-9._-]{1,200}$/.test(id)) return NextResponse.json({ error: "Request not found" }, { status: 404 });
  let input;
  try {
    const reader = req.body?.getReader(); const chunks: Uint8Array[] = []; let size = 0;
    if (!reader) throw new Error("Missing body");
    while (true) { const part = await reader.read(); if (part.done) break; size += part.value.length; if (size > 32768) { await reader.cancel(); return NextResponse.json({ error: "Reply is too large" }, { status: 413 }); } chunks.push(part.value); }
    input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch { return NextResponse.json({ error: "Invalid reply" }, { status: 400 }); }
  const text = typeof input?.text === "string" ? input.text.trim() : "";
  const replyToKey = input?.replyToKey ?? null;
  const replyId = input?.replyId ?? randomUUID();
  if (!text || text.length > REQUEST_REPLY_MAX_LENGTH || (replyToKey !== null && (typeof replyToKey !== "string" || replyToKey.length > 200)) || typeof replyId !== "string" || !/^[a-fA-F0-9]{8}-(?:[a-fA-F0-9]{4}-){3}[a-fA-F0-9]{12}$/.test(replyId)) return NextResponse.json({ error: `Enter a reply of 1–${REQUEST_REPLY_MAX_LENGTH} characters` }, { status: 400 });
  try {
    const user = await sanityServer.fetch<{ _id: string; name?: string | null; email: string; mustChangePassword?: boolean } | null>(
      `*[_type == "clientPortalUser" && _id == $userId && status != "suspended"][0]{_id, name, email, mustChangePassword}`, { userId: session.userId });
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (user.mustChangePassword) return NextResponse.json({ error: "Please change your password before replying" }, { status: 403 });
    for (let attempt = 0; attempt < 3; attempt++) {
      const ticket = await sanityServer.fetch<Ticket | null>(`*[_type == "clientPortalTicket" && _id == $id && portalUserId == $userId][0]`, { id, userId: session.userId });
      if (!ticket) return NextResponse.json({ error: "Request not found" }, { status: 404 });
      const notes = ticket.ticketNotes ?? [];
      const duplicate = notes.find(note => note._key === replyId);
      if (duplicate) {
        if (duplicate.authorType !== "client" || duplicate.authorId !== user._id || duplicate.text !== text || (duplicate.replyToKey ?? null) !== replyToKey) return NextResponse.json({ error: "Reply identifier already used. Refresh this request before sending again." }, { status: 409 });
        return NextResponse.json(view(ticket));
      }
      if (replyToKey !== null && !(replyToKey === LEGACY_NOTE_KEY ? ticket.adminNotes : notes.some(note => note._key === replyToKey && note.authorType !== "client"))) return NextResponse.json({ error: "The team note you are replying to was not found" }, { status: 400 });
      const note: TicketNote = { _key: replyId, text, createdAt: new Date().toISOString(), authorType: "client", authorId: user._id, authorName: user.name?.trim() || user.email, replyToKey };
      let updated: Ticket;
      try {
        updated = await sanityWriteClient.patch(id).ifRevisionId(ticket._rev).setIfMissing({ ticketNotes: [] }).append("ticketNotes", [note]).set({ updatedAt: note.createdAt }).commit() as Ticket;
      } catch (error) {
        const conflict = error as { statusCode?: number; code?: string };
        if (conflict.statusCode === 409 || conflict.code === "40001") continue;
        throw error;
      }
      await sendPushNotificationToAudience({ title: "New reply to client request", body: `${user.name || user.email}: ${text.slice(0, 160)}`, href: `/admin/portal-requests?requestId=${encodeURIComponent(id)}`, tag: `client-request-reply:${id}:${note._key}` }, { module: "clients", action: "view" }).catch(error => console.error("CLIENT_REQUEST_REPLY_PUSH_ERR:", error));
      return NextResponse.json(view(updated), { status: 201 });
    }
    return NextResponse.json({ error: "This request changed while you were replying. Please try again." }, { status: 409 });
  } catch (error) {
    console.error("CLIENT_REQUEST_REPLY_ERR:", error);
    return NextResponse.json({ error: "Unable to send your reply. Please try again." }, { status: 500 });
  }
}
export const POST = withActivity("/api/portal/tickets/[id]/replies", "POST", handlePOST);
