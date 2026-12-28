export const REQUEST_REPLY_MAX_LENGTH = 5000;
export const LEGACY_NOTE_KEY = "legacy";
export type TicketNote = {
  _key: string;
  text: string;
  createdAt: string;
  editedAt?: string;
  authorType?: "team" | "client";
  authorName?: string;
  authorId?: string;
  replyToKey?: string | null;
};
export function teamNoteAuthorId(session: { staffId: string | null; isOwner: boolean } | null): string | null {
  if (!session) return null;
  if (session.staffId) return `admin:staff:${session.staffId}`;
  return session.isOwner ? "admin:owner" : null;
}
export function canManageTeamNote(note: Pick<TicketNote, "authorType" | "authorId">, viewerAuthorId: string | null) {
  return !!viewerAuthorId && note.authorType !== "client" && !!note.authorId && note.authorId === viewerAuthorId;
}
export function replyPreview(notes: TicketNote[], legacy: string | null, key?: string | null) {
  if (!key) return undefined;
  return (key === LEGACY_NOTE_KEY ? legacy : notes.find(note => note._key === key)?.text) || "This team note was removed.";
}
export function mergeRequestUpdates<T extends { _id: string; updatedAt: string }>(previous: T[], incoming: T[]): T[] {
  const existing = new Map(previous.map(ticket => [ticket._id, ticket]));
  return incoming.map(ticket => {
    const current = existing.get(ticket._id);
    return current && current.updatedAt > ticket.updatedAt ? current : ticket;
  });
}
