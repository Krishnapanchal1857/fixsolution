"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { FileUp, ImagePlus, MapPin, Mic } from "lucide-react";

export function HomeHero() {
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [imageNames, setImageNames] = useState<string[]>([]);
  const [docNames, setDocNames] = useState<string[]>([]);
  const [voiceUnsupported, setVoiceUnsupported] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);
  const docInput = useRef<HTMLInputElement>(null);

  const onImageFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const names = Array.from(files).map((f) => f.name);
    setImageNames((prev) => [...prev, ...names].slice(0, 8));
  };

  const onDocFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const names = Array.from(files).map((f) => f.name);
    setDocNames((prev) => [...prev, ...names].slice(0, 8));
  };

  const startVoice = () => {
    const w = window as unknown as Record<string, unknown>;
    const SR = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as
      | (new () => {
          lang: string;
          onresult: ((event: { results?: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          start: () => void;
        })
      | undefined;
    if (!SR) {
      setVoiceUnsupported(true);
      return;
    }
    const rec = new SR();
    rec.lang = "en-IN";
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? "";
      if (transcript) setProblem((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.start();
  };

  return (
    <section
      className="relative overflow-hidden rounded-[24px] border border-line"
      aria-labelledby="home-hero-heading"
    >
      <div className="absolute inset-0">
        <Image src="/images/hero-mumbai.jpg" alt="" fill className="object-cover" sizes="100vw" priority />
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,19,31,0.88),rgba(7,19,31,0.55)_55%,rgba(7,19,31,0.92))]" />
      <span
        aria-hidden
        className="pointer-events-none absolute right-6 top-6 rounded-full border border-white/25 bg-black/30 px-3 py-1.5 text-[12px] font-medium text-white backdrop-blur-md"
      >
        <MapPin size={13} className="mr-1 inline" /> Mumbai
      </span>
      <div className="relative p-6 sm:p-10">
        <p className="eyebrow">YOUR AI PROBLEM-SOLVING ASSISTANT</p>
        <h1 id="home-hero-heading" className="display m-0 text-[34px] leading-tight text-ink sm:text-[44px]">
          How can we help you today?
        </h1>
        <p className="mt-3 max-w-[70ch] text-[15px] leading-relaxed text-soft">
          Tell us what&apos;s happening. Our AI investigates your problem, verifies relevant information and guides
          you towards the right next step.
        </p>

        <div className="glass-crystal mt-6 max-w-[760px] p-5">
          <label htmlFor="home-problem" className="font-semibold text-ink">
            Problem description
          </label>
          <textarea
            id="home-problem"
            className="field mt-2"
            rows={3}
            value={problem}
            onChange={(e) => setProblem(e.target.value)}
            placeholder="Describe the problem…"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => imageInput.current?.click()}>
              <ImagePlus size={14} /> Image
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => docInput.current?.click()}>
              <FileUp size={14} /> Document
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={startVoice}>
              <Mic size={14} /> Voice
            </button>
            {voiceUnsupported && (
              <span className="text-[12px] text-muted">Voice input is not supported in this browser.</span>
            )}
          </div>
          <input ref={imageInput} type="file" accept="image/*" multiple hidden onChange={(e) => onImageFiles(e.target.files)} />
          <input ref={docInput} type="file" multiple hidden onChange={(e) => onDocFiles(e.target.files)} />
          {imageNames.length > 0 && (
            <ul className="mt-3 space-y-1">
              {imageNames.map((name) => (
                <li key={name} className="text-[13px] text-soft">
                  {name}
                </li>
              ))}
            </ul>
          )}
          {docNames.length > 0 && (
            <ul className="mt-1 space-y-1">
              {docNames.map((name) => (
                <li key={name} className="text-[13px] text-soft">
                  {name}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[12px] text-muted">Location is off by default. Nothing is looked up from your device or GPS.</p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[13px] text-soft">You&apos;re in control. Review and approve every external action.</span>
            <button type="button" className="btn btn-primary" onClick={() => router.push("/?view=workspace")}>
              Continue
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
