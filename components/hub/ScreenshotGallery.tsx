"use client";

/* eslint-disable @next/next/no-img-element -- Images use the authorized App Hub media adapter. */
import { useEffect, useRef, useState } from "react";
import { Expand, X } from "lucide-react";

export default function ScreenshotGallery({
  appName,
  screenshots,
}: {
  appName: string;
  screenshots: string[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    if (selected === null) return;
    const viewer = dialog.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (viewer && !viewer.open) viewer.showModal();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [selected]);

  if (!screenshots.length) return null;

  return (
    <section className="mt-10" aria-labelledby="screenshots-heading">
      <h2 id="screenshots-heading" className="text-2xl font-semibold">
        A closer look
      </h2>
      <p className="hub-muted mt-2 text-sm">
        Select a screenshot to see the full image.
      </p>
      <div className="mt-5 flex snap-x gap-5 overflow-x-auto pb-4">
        {screenshots.map((src, i) => (
          <button
            key={src}
            type="button"
            onClick={() => setSelected(i)}
            aria-label={`Enlarge ${appName} screenshot ${i + 1}`}
            aria-haspopup="dialog"
            className="hub-card group relative shrink-0 snap-start overflow-hidden rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400"
            style={{ width: "min(22rem, 80vw)", height: "32rem" }}
          >
            <img
              src={src}
              alt={`${appName} screenshot ${i + 1}`}
              className="h-full w-full object-cover object-top"
              loading="lazy"
            />
            <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-slate-950/90 px-4 py-4 text-sm font-medium text-white">
              <Expand size={18} aria-hidden="true" />
              View full screenshot
            </span>
          </button>
        ))}
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="screenshot-viewer-title"
        onClose={() => setSelected(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        className="hub-card m-auto overflow-y-auto rounded-2xl p-0 backdrop:bg-black/80"
        style={{ width: "min(64rem, calc(100vw - 2rem))", maxHeight: "92dvh", color: "var(--hub-fg)" }}
      >
        <div className="hub-card sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <h3 id="screenshot-viewer-title" className="font-semibold">
            {appName} · Screenshot {(selected ?? 0) + 1}
          </h3>
          <button
            type="button"
            autoFocus
            onClick={() => dialog.current?.close()}
            aria-label="Close screenshot"
            className="hub-outline rounded-lg p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            <X size={24} aria-hidden="true" />
          </button>
        </div>
        {selected !== null && (
          <img
            src={screenshots[selected]}
            alt={`${appName} screenshot ${selected + 1}, full size`}
            className="mx-auto block h-auto w-full max-w-3xl"
          />
        )}
      </dialog>
    </section>
  );
}
