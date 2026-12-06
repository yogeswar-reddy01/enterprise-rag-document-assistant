import { useState } from "react";
import { Badge } from "./Common.jsx";

function CitationCard({ index, c }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-100 text-xs font-semibold text-slate-600">
          {index}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.filename}</span>
        <Badge tone={c.department === "HR" ? "red" : c.department === "IT" ? "sky" : c.department === "Finance" ? "green" : c.department === "Admin" ? "violet" : "slate"}>{c.department}</Badge>
        {c.page != null && <span className="text-xs text-slate-500">page {c.page}</span>}
        <span className="hidden text-xs text-slate-500 sm:inline">match {Math.round(c.score * 100)}%</span>
        <svg className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4z" />
        </svg>
      </button>
      {open && (
        <div className="border-t border-slate-200 bg-slate-50 px-4 py-3">
          <p className="mb-1 text-xs text-slate-500">Passage used from this document (chunk {c.chunk_index})</p>
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
            {c.text || c.snippet}
          </p>
        </div>
      )}
    </div>
  );
}

export default function AnswerView({ item }) {
  const { answer, steps, is_procedural, answer_found, citations, role } = item;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        Answered for
        <Badge tone="slate">{role}</Badge>
        {is_procedural && <Badge tone="green">How-to</Badge>}
      </div>

      {answer_found ? (
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <p className="max-w-3xl text-base leading-7 text-slate-800 dark:text-slate-100">{answer}</p>
          {is_procedural && steps.length > 0 && (
            <ol className="mt-6 max-w-3xl">
              {steps.map((s, i) => (
                <li key={i} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < steps.length - 1 && <span className="absolute left-3 top-7 h-full w-px bg-slate-200 dark:bg-slate-700" />}
                  <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-accent bg-white text-xs font-semibold text-accent dark:bg-slate-900">{i + 1}</span>
                  <span className="pt-0.5 leading-7 text-slate-700 dark:text-slate-200">{s}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="font-semibold">No answer in the documents available to {role}.</p>
          <p className="mt-1 text-sm">Try rephrasing, or switch to a role that has access to the right department.</p>
        </div>
      )}

      {citations.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-slate-700">Sources ({citations.length})</h2>
          <div className="space-y-2">
            {citations.map((c, i) => (
              <CitationCard key={`${c.document_id}-${c.chunk_index}-${i}`} index={i + 1} c={c} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
