import { isDeepStrictEqual } from "node:util";
import { pathToFileURL } from "node:url";
import { writeFileSync } from "node:fs";

const OWNER = "admin:owner";
const missingAuthor = value => value === undefined || value === null || value === "";

export function ownerAttributionPlan(ticket) {
  const changes = {};
  let teamNotes = 0;
  let legacyNotes = 0;
  if (Array.isArray(ticket.ticketNotes)) {
    const notes = ticket.ticketNotes.map(note => {
      if (!note || typeof note !== "object" || Array.isArray(note) || typeof note.text !== "string" || ![undefined, null, "team"].includes(note.authorType) || !missingAuthor(note.authorId)) return note;
      teamNotes++;
      return { ...note, authorId: OWNER };
    });
    if (teamNotes) changes.ticketNotes = notes;
  }
  if (typeof ticket.adminNotes === "string" && ticket.adminNotes.trim() && missingAuthor(ticket.adminNotesAuthorId)) {
    changes.adminNotesAuthorId = OWNER;
    legacyNotes++;
  }
  return { changes, teamNotes, legacyNotes };
}

function applicationDocument(doc) {
  const result = { ...doc };
  delete result._rev;
  delete result._updatedAt;
  return result;
}

export async function attributeOwnerRequestNotes(store, { apply = false } = {}) {
  const tickets = await store.fetch('*[_type == "clientPortalTicket"]{_id}');
  const report = { dryRun: !apply, scannedRequests: tickets.length, changedRequests: 0, assignedTeamNotes: 0, assignedLegacyNotes: 0 };
  for (const ticket of tickets) {
    let complete = false;
    for (let attempt = 0; attempt < 5; attempt++) {
      const current = await store.getDocument(ticket._id);
      if (!current || current._type !== "clientPortalTicket") { complete = true; break; }
      const plan = ownerAttributionPlan(current);
      if (!plan.teamNotes && !plan.legacyNotes) { complete = true; break; }
      if (apply) {
        let updated;
        try { updated = await store.patch(current._id).ifRevisionId(current._rev).set(plan.changes).commit(); }
        catch (error) {
          if (error.statusCode === 409 || error.code === "40001") continue;
          throw error;
        }
        if (!isDeepStrictEqual(applicationDocument(updated), applicationDocument({ ...current, ...plan.changes }))) throw new Error("Ownership verification failed: unexpected application data change");
      }
      report.changedRequests++;
      report.assignedTeamNotes += plan.teamNotes;
      report.assignedLegacyNotes += plan.legacyNotes;
      complete = true;
      break;
    }
    if (!complete) throw new Error("Concurrent request changes prevented attribution. Rerun safely to finish.");
  }
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { default: nextEnv } = await import("@next/env");
  nextEnv.loadEnvConfig(process.cwd(), false, { info() {}, error() {} });
  const { documentStore } = await import("../lib/documents/store.mjs");
  const report = await attributeOwnerRequestNotes(documentStore, { apply: process.argv.includes("--apply") });
  const reportPath = process.argv.find(arg => arg.startsWith("--report="))?.slice("--report=".length);
  if (reportPath) writeFileSync(reportPath, JSON.stringify({ ...report, completedAt: new Date().toISOString() }, null, 2) + "\n");
  console.log(JSON.stringify(report));
}
