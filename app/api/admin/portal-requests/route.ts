import { NextRequest, NextResponse } from "next/server";
import { getSessionInfo, requirePermission } from "@/lib/admin/permissions";
import { sanityServer } from "@/lib/sanityServer";
import { teamNoteAuthorId } from "@/lib/portal/ticketNotes";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const authErr = await requirePermission(req, "clients", "view");
  if (authErr) return authErr;

  try {
    const tickets = await sanityServer.fetch(
      `*[_type == "clientPortalTicket"] | order(updatedAt desc){
        _id, title, description, status, priority, projectId, projectName,
        portalUserId, stripeCustomerId, pipelineContactId, clientEmail,
        createdAt, updatedAt, adminNotes, adminNotesAuthorId, ticketNotes, driveFolderId, attachments
      }`
    );
    return NextResponse.json({ tickets, noteAuthorId: teamNoteAuthorId(getSessionInfo(req)) });
  } catch (err) {
    console.error("ADMIN_PORTAL_REQUESTS_GET_ERR:", err);
    return NextResponse.json({ error: "Failed to load client requests" }, { status: 500 });
  }
}
