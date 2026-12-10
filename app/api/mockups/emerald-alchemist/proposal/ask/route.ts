import { randomUUID } from "node:crypto";
import { proposalBody, ProposalInputError } from "@/lib/mockups/emerald-alchemist/request";
import { NextRequest, NextResponse } from "next/server";
import { withActivity } from "@/lib/audit/withActivity";
import { sanityWriteClient } from "@/lib/sanity.write";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleActivityPOST(req: NextRequest) {
  try {
    const body = await proposalBody(req);
    const kind: "question" | "call" = body.kind === "call" ? "call" : "question";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const preferredTime = typeof body.preferredTime === "string" ? body.preferredTime.trim() : "";

    if (!name || name.length > 120 || !email || email.length > 254 || message.length > 4000 || preferredTime.length > 200 || (typeof body.phone === "string" && body.phone.length > 100)) {
      return NextResponse.json({ error: "Name and email are required." }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "A valid email address is required." }, { status: 400 });
    }
    if (kind === "question" && !message) {
      return NextResponse.json({ error: "Please add a short message." }, { status: 400 });
    }

    const now = new Date().toISOString();
    const notes = kind === "call"
      ? `Source: The Emerald Alchemist proposal — request a call\nPreferred time: ${preferredTime || "not specified"}\n${message}`
      : `Source: The Emerald Alchemist proposal — ask a question\n${message}`;

    const contactId = `emerald-question-${randomUUID()}`;
    await sanityWriteClient.transaction().create({
      _id: contactId,
      _type: "pipelineContact",
      name,
      email: email.toLowerCase(),
      phone: typeof body.phone === "string" ? body.phone.trim() : "",
      company: "The Emerald Alchemist",
      source: kind === "call" ? "The Emerald Alchemist proposal — request a call" : "The Emerald Alchemist proposal — ask a question",
      notes,
      owner: null,
      stage: "new-lead",
      stageEnteredAt: now,
      estimatedValue: null,
      stripeCustomerId: null,
      closedAt: null,
    }).create({
      _type: "pipelineActivity",
      contactId,
      type: "created",
      text: kind === "call" ? "Requested a call about the The Emerald Alchemist proposal" : "Asked a question about the The Emerald Alchemist proposal",
      fromStage: null,
      toStage: "new-lead",
      author: "The Emerald Alchemist proposal",
    }).commit();

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    if (err instanceof ProposalInputError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("EMERALD_PROPOSAL_ASK_ERR:", err);
    return NextResponse.json({ error: "Could not send your message. Please try again." }, { status: 500 });
  }
}

export const POST = withActivity("/api/mockups/emerald-alchemist/proposal/ask", "POST", handleActivityPOST);
