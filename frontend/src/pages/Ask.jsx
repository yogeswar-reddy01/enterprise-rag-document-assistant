import { useState } from "react";
import { ask } from "../api";
import { useRole } from "../RoleContext.jsx";
import AnswerView from "../components/AnswerView.jsx";
import { Badge, Button, Icon } from "../components/Common.jsx";
import { useToast } from "../components/Common.jsx";

const EXAMPLES = [
  "How do I apply for leave?",
  "What documents are needed for onboarding?",
  "How do I set up the company VPN?",
  "What is the expense reimbursement process?",
];

export default function Ask() {
  const { role, allowedDepartments } = useRole();
  const { notify } = useToast();
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  async function submit(e) {
    e?.preventDefault();
    const q = question.trim();
    if (!q || loading) return;
    setLoading(true);
    setError(null);
    try {
      setResult({ ...(await ask(q, role)), asked: q });
    } catch (err) {
      setError(err.message);
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`mx-auto max-w-4xl ${result || loading ? "" : "pt-8 sm:pt-16"}`}>
      {!result && !loading && (
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">What can I help you find?</h1>
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Answers are grounded in documents available to {role}.</p>
        </div>
      )}

      {result && (
        <div className="mb-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Question</p>
          <h1 className="mt-2 text-xl font-semibold leading-snug sm:text-2xl">{result.asked}</h1>
        </div>
      )}

      {!result && !loading && (
        <div className="mb-5 flex flex-wrap justify-center gap-2">
          {allowedDepartments.map((department) => (
            <Badge key={department} tone={department === "HR" ? "red" : department === "IT" ? "sky" : department === "Finance" ? "green" : department === "Admin" ? "violet" : "slate"}>{department}</Badge>
          ))}
        </div>
      )}

      <form onSubmit={submit} className="rounded-2xl border border-slate-300 bg-white p-2 shadow-sm focus-within:border-accent dark:border-slate-700 dark:bg-slate-900">
        <label htmlFor="question" className="sr-only">Your question</label>
        <textarea id="question" rows={result || loading ? 2 : 3} value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) submit(event); }} maxLength={2000} placeholder="Ask about a policy, process, or document..." className="max-h-40 w-full resize-none bg-transparent px-3 py-2 text-base outline-none placeholder:text-slate-400 sm:text-lg" />
        <div className="flex items-center justify-between px-1 pb-1">
          <span className="hidden text-xs text-slate-400 sm:inline">Enter to send · Shift+Enter for a new line</span>
          <Button type="submit" disabled={loading || !question.trim()} className="ml-auto h-9 px-3">
            {loading ? "Searching" : "Ask"}
            {!loading && <Icon name="arrow" className="h-4 w-4" />}
          </Button>
        </div>
      </form>

      {!result && !loading && (
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {EXAMPLES.map((example) => (
            <button key={example} type="button" onClick={() => setQuestion(example)} className="flex min-h-12 items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800">
              <Icon name="ask" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              {example}
            </button>
          ))}
        </div>
      )}

      {loading && (
        <div className="mt-6 space-y-3" aria-live="polite">
          <div className="h-5 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="space-y-3">
              <div className="h-4 w-full animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-11/12 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
        </div>
      )}

      {error && !loading && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">{error}</p>}
      {result && !loading && <div className="mt-6"><AnswerView item={result} /></div>}
    </div>
  );
}
