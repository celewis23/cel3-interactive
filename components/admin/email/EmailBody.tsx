"use client";

import { useEffect, useRef, useState } from "react";
import type { GmailAttachment } from "@/lib/gmail/types";
import { attachmentForLink } from "@/lib/gmail/emailViewHelpers";
import { AttachmentPreview } from "./AttachmentPreview";

const NO_ATTACHMENTS: GmailAttachment[] = [];

/** Keep email styles in their own document, away from the admin UI. */
export default function EmailBody({ html, messageId, attachments = NO_ATTACHMENTS }: { html: string; messageId?: string; attachments?: GmailAttachment[] }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [preview, setPreview] = useState<GmailAttachment | null>(null);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    let observer: ResizeObserver | undefined;
    let detachLinks: (() => void) | undefined;
    const measure = () => {
      const body = frame.contentDocument?.body;
      if (body) frame.style.height = `${Math.ceil(Math.max(body.scrollHeight, body.getBoundingClientRect().height))}px`;
    };
    const loaded = () => {
      observer?.disconnect();
      detachLinks?.();
      const doc = frame.contentDocument;
      const body = doc?.body;
      if (!doc || !body) return;
      // Email-supplied targets must not trap external links inside the sandbox.
      for (const link of body.querySelectorAll<HTMLAnchorElement>("a[href]")) {
        link.target = link.getAttribute("href")?.startsWith("#") ? "_self" : "_blank";
        link.rel = "noopener noreferrer";
        link.referrerPolicy = "no-referrer";
      }
      for (const image of body.querySelectorAll("img")) image.referrerPolicy = "no-referrer";
      const clicked = (event: MouseEvent) => {
        const element = event.target as Element | null;
        const link = element?.closest?.("a[href]") as HTMLAnchorElement | null;
        if (!link) return;
        const raw = link.getAttribute("href") ?? "";
        if (raw.startsWith("#")) return;
        let url: URL;
        try { url = new URL(raw, window.location.href); } catch { event.preventDefault(); return; }
        if (!["https:", "http:", "mailto:", "tel:"].includes(url.protocol)) { event.preventDefault(); return; }
        const attachment = messageId ? attachmentForLink(url.href, window.location.origin, messageId, attachments) : undefined;
        if (attachment) {
          event.preventDefault();
          // Keep private files in this signed-in WebView instead of an unauthenticated browser tab.
          setPreview(attachment);
        }
      };
      doc.addEventListener("click", clicked);
      detachLinks = () => doc.removeEventListener("click", clicked);
      observer = new ResizeObserver(measure);
      observer.observe(body);
      measure();
    };
    frame.addEventListener("load", loaded);
    loaded();
    return () => {
      frame.removeEventListener("load", loaded);
      observer?.disconnect();
      detachLinks?.();
    };
  }, [html, messageId, attachments]);

  return (
    <><iframe
      ref={frameRef}
      title="Email message body"
      className="block w-full border-0 bg-white"
      // Scripts remain disabled; same-origin access lets us measure the body
      // and lets inline images use the authenticated attachment endpoint.
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      srcDoc={`<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="script-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'"><base target="_blank"><style>html{background:white;color:#111827}body{margin:0;padding:16px 20px;display:flow-root;box-sizing:border-box;font:14px/1.5 Arial,sans-serif;overflow-wrap:break-word}img{max-width:100%;height:auto}</style></head><body>${html}</body></html>`}
    />
    {preview && messageId && <AttachmentPreview key={`${messageId}:${preview.attachmentId}`} messageId={messageId} attachment={preview} onClose={() => setPreview(null)} />}</>
  );
}
