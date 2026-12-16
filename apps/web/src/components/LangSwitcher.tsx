"use client";

import { Globe } from "lucide-react";
import { LANG_LABELS, Lang, useLang } from "@/lib/i18n";

const LANGS: Lang[] = ["en", "hi", "mr", "gu"];

export function LangSwitcher() {
  const { lang, setLang } = useLang();

  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-zinc-950 px-2 py-1 text-xs">
      <Globe className="h-3.5 w-3.5 text-zinc-400" />
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        aria-label="Language"
        className="cursor-pointer border-none bg-transparent pr-1 text-xs font-semibold text-zinc-200 focus:outline-none"
      >
        {LANGS.map((code) => (
          <option key={code} value={code} className="bg-zinc-950 text-white">
            {LANG_LABELS[code]}
          </option>
        ))}
      </select>
    </div>
  );
}
