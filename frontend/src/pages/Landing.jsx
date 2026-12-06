import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useRole } from "../RoleContext.jsx";
import { Badge, Button, Card, Icon } from "../components/Common.jsx";
import { listDocuments, listHistory } from "../api";
import { formatDate } from "../ui.jsx";

export default function Landing() {
  const { role, roles, roleMap, departments } = useRole();
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsFailed, setStatsFailed] = useState(false);
  const [recentQuestions, setRecentQuestions] = useState([]);
  const [recentLoading, setRecentLoading] = useState(true);

  const toneFor = (department) =>
    department === "HR" ? "red"
      : department === "IT" ? "sky"
        : department === "Finance" ? "green"
          : department === "Admin" ? "violet"
            : "slate";

  useEffect(() => {
    let live = true;
    setStatsLoading(true);
    setStatsFailed(false);
    Promise.all([
      listDocuments({ department: null, role: null }),
      listHistory("Admin"),
    ])
      .then(([documents, adminHistory]) => {
        if (!live) return;
        setStats({
          documents: documents.length,
          questions: adminHistory.length,
          departments: departments.length,
          passages: documents.reduce((total, document) => total + document.chunk_count, 0),
        });
      })
      .catch(() => live && setStatsFailed(true))
      .finally(() => live && setStatsLoading(false));
    return () => { live = false; };
  }, [departments.length]);

  useEffect(() => {
    let live = true;
    setRecentLoading(true);
    if (!role) return () => { live = false; };
    listHistory(role)
      .then((items) => live && setRecentQuestions(items.slice(0, 3)))
      .catch(() => live && setRecentQuestions([]))
      .finally(() => live && setRecentLoading(false));
    return () => { live = false; };
  }, [role]);

  return (
    <div className="mx-auto max-w-6xl space-y-12 sm:space-y-16">
      <div className="landing-grid relative isolate overflow-hidden rounded-2xl py-6 sm:px-2 lg:py-10">
        <div className="landing-glow pointer-events-none absolute inset-0 -z-10" />
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,.75fr)]">
          <section className="pt-2 sm:pt-6 lg:py-10">
            <Badge tone="green">Role-aware knowledge</Badge>
            <h1 className="mt-5 max-w-2xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
              Find answers in company documents, with clear sources.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-400">
              Search only the departments available to your role. Every answer links back to the passage it used.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/ask">
                <Button>Ask a question <Icon name="arrow" className="h-4 w-4" /></Button>
              </Link>
              <Link to="/upload">
                <Button variant="secondary">Upload documents</Button>
              </Link>
            </div>
          </section>

          <div className="relative">
            <div className="landing-file-card absolute -right-1 -top-10 hidden rotate-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 sm:block">PDF</div>
            <div className="landing-file-card landing-file-card-delay absolute -bottom-12 left-8 hidden -rotate-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 sm:block">DOCX</div>
            <div className="landing-file-card landing-file-card-slow absolute -right-4 bottom-20 hidden rotate-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 md:block">TXT</div>
            <Card className="relative p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Role access</h2>
                <Badge>{role}</Badge>
              </div>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Departments visible to each role</p>
              <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
                {roles.map((item) => (
                  <div key={item} className="flex items-start gap-3 py-3">
                    <span className={`w-20 shrink-0 text-sm ${item === role ? "font-semibold" : "text-slate-500 dark:text-slate-400"}`}>{item}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {roleMap[item].map((department) => (
                        <Badge key={department} tone={toneFor(department)}>{department}</Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>

      <section>
        <div className="mb-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Role-aware answers</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Same question, two roles</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <Badge tone="red">HR</Badge>
              <span className="text-xs text-slate-400">Question</span>
            </div>
            <p className="mt-4 text-base font-semibold">How many days of paid annual leave do I get?</p>
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-sm leading-6">24 days of paid annual leave per year.</p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Badge tone="slate">1 · hr_leave_policy.txt · HR</Badge>
                <Badge tone="slate">2 · hr_leave_policy.txt · HR</Badge>
              </div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <Badge tone="sky">IT</Badge>
              <span className="text-xs text-slate-400">Question</span>
            </div>
            <p className="mt-4 text-base font-semibold">How many days of paid annual leave do I get?</p>
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              No answer in the documents available to IT
            </div>
          </Card>
        </div>
        <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
          Access is enforced on the server before the AI sees anything.
        </p>
      </section>

      {!statsFailed && (
        <section>
          <Card className="grid grid-cols-2 divide-x divide-y divide-slate-100 overflow-hidden sm:grid-cols-4 sm:divide-y-0 dark:divide-slate-800">
            {[
              ["Documents", stats?.documents],
              ["Questions asked", stats?.questions],
              ["Departments", stats?.departments ?? departments.length],
              ["Searchable passages", stats?.passages],
            ].map(([label, value]) => (
              <div key={label} className="px-4 py-5 text-center sm:px-6">
                {statsLoading ? (
                  <div className="mx-auto h-7 w-16 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                ) : (
                  <p className="text-2xl font-semibold tracking-tight">{value}</p>
                )}
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{label}</p>
              </div>
            ))}
          </Card>
        </section>
      )}

      <section>
        <div className="mb-5 flex items-end justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Your workspace</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">Recent questions</h2>
          </div>
          <Link to="/history" className="text-sm font-medium text-accent hover:underline">View history</Link>
        </div>

        {recentLoading ? (
          <Card className="divide-y divide-slate-100 dark:divide-slate-800">
            {[1, 2, 3].map((item) => (
              <div key={item} className="px-4 py-3">
                <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                <div className="mt-2 h-3 w-32 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
              </div>
            ))}
          </Card>
        ) : recentQuestions.length === 0 ? (
          <Card className="px-6 py-10 text-center">
            <Icon name="history" className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">No questions asked yet</p>
            <Link to="/ask">
              <Button className="mt-4">Ask a question</Button>
            </Link>
          </Card>
        ) : (
          <Card className="divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
            {recentQuestions.map((item) => (
              <Link
                key={item.id}
                to={`/history/${item.id}`}
                className="flex items-center justify-between gap-4 px-4 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{item.question}</p>
                  <p className="mt-1 text-xs text-slate-400">{formatDate(item.created_at)}</p>
                </div>
                <Badge tone={toneFor(item.role)}>{item.role}</Badge>
              </Link>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}
