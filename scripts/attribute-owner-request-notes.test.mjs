import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { createDocumentStore } from "../lib/documents/store.mjs";
import { attributeOwnerRequestNotes, ownerAttributionPlan } from "./attribute-owner-request-notes.mjs";

test("owner attribution changes only missing authors on team and legacy notes", async () => {
  const db = new PGlite();
  try {
    await db.exec(readFileSync("db/migrations/015_document_store.sql", "utf8"));
    const store = createDocumentStore(async (query, params) => (await db.query(query, params)).rows);
    const notes = [
      { _key: "old", text: "Old note", createdAt: "2026-01-01" },
      { _key: "empty", text: "Empty author", authorType: "team", authorId: "" },
      { _key: "null", text: "Null author", authorType: "team", authorId: null },
      { _key: "staff", text: "Staff note", authorType: "team", authorId: "admin:staff:a" },
      { _key: "client", text: "Client reply", authorType: "client", authorId: "client-a", replyToKey: "old" },
      { _key: "client-missing-id", text: "Client note", authorType: "client" },
      { _key: "future", text: "Future type", authorType: "other" },
      null, "Malformed legacy entry",
    ];
    const original = await store.create({ _id: "ticket", _type: "clientPortalTicket", status: "waiting_on_client", updatedAt: "2026-01-02", createdAt: "2026-01-01", adminNotes: "Legacy note", ticketNotes: notes, attachments: [{ name: "Original file" }] });
    await store.create({ _id: "staff-ticket", _type: "clientPortalTicket", adminNotes: "Staff legacy note", adminNotesAuthorId: "admin:staff:a" });
    await store.create({ _id: "unrelated", _type: "otherDocument", adminNotes: "Do not change", ticketNotes: [notes[0]] });
    const dryRun = await attributeOwnerRequestNotes(store);
    assert.deepEqual(dryRun, { dryRun: true, scannedRequests: 2, changedRequests: 1, assignedTeamNotes: 3, assignedLegacyNotes: 1 });
    assert.deepEqual(await store.getDocument("ticket"), original);
    const applied = await attributeOwnerRequestNotes(store, { apply: true });
    assert.equal(applied.changedRequests, 1);
    const changed = await store.getDocument("ticket");
    assert.equal(changed.adminNotesAuthorId, "admin:owner");
    for (const note of changed.ticketNotes.slice(0, 3)) assert.equal(note.authorId, "admin:owner");
    assert.deepEqual(changed.ticketNotes.slice(3), notes.slice(3));
    for (const field of ["status", "updatedAt", "createdAt", "adminNotes", "attachments"]) assert.deepEqual(changed[field], original[field]);
    assert.equal((await store.getDocument("staff-ticket")).adminNotesAuthorId, "admin:staff:a");
    assert.deepEqual((await store.getDocument("unrelated")).ticketNotes, [notes[0]]);
    const repeated = await attributeOwnerRequestNotes(store, { apply: true });
    assert.equal(repeated.changedRequests, 0);
    assert.equal((await store.getDocument("ticket"))._rev, changed._rev);
    assert.deepEqual(ownerAttributionPlan({ ticketNotes: null, adminNotes: " " }).changes, {});
  } finally { await db.close(); }
});

test("attribution retries preserve replies received during the change", async () => {
  const db = new PGlite();
  try {
    await db.exec(readFileSync("db/migrations/015_document_store.sql", "utf8"));
    const store = createDocumentStore(async (query, params) => (await db.query(query, params)).rows);
    await store.create({ _id: "ticket", _type: "clientPortalTicket", ticketNotes: [{ _key: "team", text: "Old note" }] });
    const patch = store.patch;
    let raced = false;
    store.patch = id => {
      const mutation = patch(id), commit = mutation.commit.bind(mutation);
      mutation.commit = async () => {
        if (!raced) { raced = true; await patch(id).append("ticketNotes", [{ _key: "reply", authorType: "client", text: "Concurrent client reply" }]).commit(); }
        return commit();
      };
      return mutation;
    };
    const result = await attributeOwnerRequestNotes(store, { apply: true });
    assert.equal(result.assignedTeamNotes, 1);
    const document = await store.getDocument("ticket");
    assert.equal(document.ticketNotes[0].authorId, "admin:owner");
    assert.deepEqual(document.ticketNotes[1], { _key: "reply", authorType: "client", text: "Concurrent client reply" });
  } finally { await db.close(); }
});
