"use client";

/* eslint-disable @next/next/no-img-element -- Images use the authorized App Hub media adapter. */
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";

export default function ScreenshotGallery({ appName, screenshots }: { appName: string; screenshots: string[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const slides = useRef<HTMLDivElement>(null);
  const current = useRef(0);
  const [selected, setSelected] = useState(0);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    if (!opened) return;
    const viewer = dialog.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (viewer && !viewer.open) viewer.showModal();
    const align = () => {
      if (slides.current) slides.current.scrollLeft = current.current * slides.current.clientWidth;
    };
    const frame = requestAnimationFrame(align);
    const observer = new ResizeObserver(align);
    if (slides.current) observer.observe(slides.current);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.body.style.overflow = previousOverflow;
    };
  }, [opened]);

  const open = (index: number) => {
    current.current = index;
    setSelected(index);
    setOpened(true);
  };
  const goTo = (index: number) => {
    if (!slides.current || index < 0 || index >= screenshots.length) return;
    current.current = index;
    setSelected(index);
    slides.current.scrollTo({ left: index * slides.current.clientWidth, behavior: "instant" });
  };

  if (!screenshots.length) return null;

  return (
    <section className="mt-10" aria-labelledby="screenshots-heading">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 id="screenshots-heading" className="text-2xl font-semibold">A closer look</h2>
          <p className="hub-muted mt-2 text-sm">Browse the screens. Select one for a larger view.</p>
        </div>
        {screenshots.length > 1 && (
          <div className="flex gap-2">
            <button type="button" aria-label="Scroll screenshots left" onClick={() => strip.current?.scrollBy({ left: -300, behavior: "smooth" })} className="hub-outline rounded-full p-2"><ChevronLeft size={22} /></button>
            <button type="button" aria-label="Scroll screenshots right" onClick={() => strip.current?.scrollBy({ left: 300, behavior: "smooth" })} className="hub-outline rounded-full p-2"><ChevronRight size={22} /></button>
          </div>
        )}
      </div>
      <div ref={strip} className="mt-5 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4" role="region" aria-label="App screenshots" tabIndex={0}>
        {screenshots.map((src, i) => (
          <button key={src} type="button" onClick={() => open(i)} aria-label={`Enlarge ${appName} screenshot ${i + 1}`} aria-haspopup="dialog"
            className="hub-card group relative shrink-0 snap-start overflow-hidden rounded-[2rem] p-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400"
            style={{ width: "min(17rem, 68vw)", aspectRatio: "9 / 19.5" }}>
            <img src={src} alt={`${appName} screenshot ${i + 1}`} className="h-full w-full rounded-[1.6rem] object-contain" loading="lazy" />
            <span className="absolute bottom-3 right-3 rounded-full bg-slate-950/90 p-2 text-white"><Expand size={18} aria-hidden="true" /></span>
          </button>
        ))}
      </div>
      <dialog ref={dialog} aria-labelledby="screenshot-viewer-title" onClose={() => setOpened(false)}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}
        onKeyDown={event => {
          if (event.key === "ArrowRight") { event.preventDefault(); goTo(current.current + 1); }
          if (event.key === "ArrowLeft") { event.preventDefault(); goTo(current.current - 1); }
        }}
        className="hub-card m-auto overflow-hidden rounded-2xl p-0 backdrop:bg-black/80"
        style={{ width: "min(64rem, calc(100vw - 2rem))", height: "92dvh", maxHeight: "92dvh", color: "var(--hub-fg)" }}>
        <div className="flex h-full min-h-0 flex-col">
          <div className="hub-card flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
            <h3 id="screenshot-viewer-title" className="font-semibold">{appName} <span className="hub-muted text-sm">· {selected + 1} / {screenshots.length}</span></h3>
            <button type="button" autoFocus onClick={() => dialog.current?.close()} aria-label="Close screenshot" className="hub-outline rounded-lg p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"><X size={24} /></button>
          </div>
          <div ref={slides} className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto" role="region" aria-label="Enlarged screenshots" tabIndex={0}
            onScroll={event => {
              const element = event.currentTarget;
              if (!element.clientWidth) return;
              const index = Math.max(0, Math.min(screenshots.length - 1, Math.round(element.scrollLeft / element.clientWidth)));
              current.current = index;
              setSelected(index);
            }}>
            {screenshots.map((src, i) => (
              <div key={src} className="min-w-0 shrink-0 snap-center overflow-y-auto" style={{ width: "100%" }} role="group" aria-label={`Screenshot ${i + 1} of ${screenshots.length}`}>
                <img src={src} alt={`${appName} screenshot ${i + 1}, full size`} className="mx-auto block h-auto w-full max-w-[30rem]" loading={i === selected ? "eager" : "lazy"} />
              </div>
            ))}
          </div>
          <div className="hub-card flex shrink-0 items-center justify-between gap-3 border-t border-white/10 px-4 py-3">
            <button type="button" onClick={() => goTo(selected - 1)} disabled={selected === 0} aria-label="Previous screenshot" className="hub-outline rounded-full p-2 disabled:opacity-30"><ChevronLeft size={24} /></button>
            <p className="hub-muted text-center text-sm" aria-live="polite">{selected + 1} of {screenshots.length} · Swipe to browse</p>
            <button type="button" onClick={() => goTo(selected + 1)} disabled={selected === screenshots.length - 1} aria-label="Next screenshot" className="hub-outline rounded-full p-2 disabled:opacity-30"><ChevronRight size={24} /></button>
          </div>
        </div>
      </dialog>
    </section>
  );
}
