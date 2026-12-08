import { NextRequest } from 'next/server';
export class ProposalInputError extends Error {}
export async function proposalBody(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (origin && origin !== req.nextUrl.origin) throw new ProposalInputError('Please submit from this proposal page.');
  if (!req.headers.get('content-type')?.includes('application/json')) throw new ProposalInputError('Expected a JSON request.');
  const reader = req.body?.getReader();
  if (!reader) throw new ProposalInputError('Missing request.');
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    for (;;) { const part = await reader.read(); if (part.done) break; size += part.value.length;
      if (size > 8192) { await reader.cancel(); throw new ProposalInputError('Your message is too long.'); }
      chunks.push(part.value);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ProposalInputError('Invalid request.');
    return body;
  } catch (error) { if (error instanceof ProposalInputError) throw error; throw new ProposalInputError('Invalid request.'); }
}
