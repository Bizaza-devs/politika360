"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Link2, Share2, Square, Volume2 } from "lucide-react";

const btn = "inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink px-3.5 py-1.5 font-head text-[13.5px] font-bold hover:bg-marker";

/** Read aloud (only when the device has a Hungarian voice) and share. Nothing is sent anywhere by us. */
export function StoryTools({ title, text }: { title: string; text: string }) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const t = window.setTimeout(() => setCanShare(typeof navigator.share === "function"), 0);
    const synth = window.speechSynthesis;
    if (!synth) return () => window.clearTimeout(t);
    const find = () => setVoice(synth.getVoices().find((v) => v.lang.toLowerCase().startsWith("hu")) ?? null);
    find();
    synth.addEventListener?.("voiceschanged", find);
    return () => {
      window.clearTimeout(t);
      synth.removeEventListener?.("voiceschanged", find);
      synth.cancel();
    };
  }, []);

  const speak = () => {
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      return setSpeaking(false);
    }
    synth.cancel();
    // One utterance per paragraph: some browsers stop in the middle of a long one.
    const parts = [title, ...text.split("\n")].filter(Boolean);
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p);
      u.lang = "hu-HU";
      if (voice) u.voice = voice;
      if (i === parts.length - 1) u.onend = () => setSpeaking(false);
      synth.speak(u);
    });
    setSpeaking(true);
  };

  const share = async () => {
    const url = window.location.href.split("#")[0];
    if (canShare) return void navigator.share({ title, url }).catch(() => {}); // closing the share sheet is not an error
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Másold ki a linket:", url);
    }
  };

  return (
    <div className="mt-5 flex flex-wrap gap-2" data-story-tools>
      {voice && (
        <button type="button" onClick={speak} aria-pressed={speaking} className={btn}>
          {speaking ? <Square className="h-4 w-4" aria-hidden /> : <Volume2 className="h-4 w-4" aria-hidden />}
          {speaking ? "Leállítom" : "Felolvasás"}
        </button>
      )}
      <button type="button" onClick={share} className={btn}>
        {copied ? <Check className="h-4 w-4" aria-hidden /> : canShare ? <Share2 className="h-4 w-4" aria-hidden /> : <Link2 className="h-4 w-4" aria-hidden />}
        <span aria-live="polite">{copied ? "Link kimásolva" : canShare ? "Megosztás" : "Link másolása"}</span>
      </button>
    </div>
  );
}
