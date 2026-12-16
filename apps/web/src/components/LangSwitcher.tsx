"use client";

import { LANG_LABELS, Lang, useLang } from "@/lib/i18n";

const LANGS: Lang[] = ["en", "hi", "mr", "gu"];

export function LangSwitcher() {
  const { lang, setLang } = useLang();

  return (
    <div className="inline-flex items-center rounded-lg border border-white/15 bg-zinc-950 p-0.5">
      {LANGS.map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
            lang === code
              ? "bg-white text-black"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          {LANG_LABELS[code]}
        </button>
      ))}
    </div>
  );
}
