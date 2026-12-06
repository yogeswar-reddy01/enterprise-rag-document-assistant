import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getHistory, listHistory } from "../api";
import { useRole } from "../RoleContext.jsx";
import AnswerView from "../components/AnswerView.jsx";
import { Badge, Card, EmptyState, Icon, useToast } from "../components/Common.jsx";
import { formatDate } from "../ui.jsx";

export default function History() {
  const { role } = useRole();
  const { notify } = useToast();
  const { id } = useParams();
  const [items, setItems] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);

  useEffect(() => {
    let live = true;
    setListLoading(true);
    setListError(null);
    listHistory(role)
      .then((result) => live && setItems(result))
      .catch((error) => {
        if (!live) return;
        setListError(error.message);
        notify(error.message, "error");
      })
      .finally(() => live && setListLoading(false));
    return () => { live = false; };
  }, [role, notify]);

  useEffect(() => {
    setDetail(null);
    setDetailError(null);
    if (!id) return;
    let live = true;
    setDetailLoading(true);
    getHistory(id, role)
      .then((result) => live && setDetail(result))
      .catch((error) => {
        if (!live) return;
        setDetailError(error.message);
        notify(error.message, "error");
      })
      .finally(() => live && setDetailLoading(false));
    return () => { live = false; };
  }, [id, role, notify]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Saved conversations</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Question history</h1>
        </div>
        <Badge>{role}</Badge>
      </div>

      <div className="grid min-h-[520px] overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="border-b border-slate-200 lg:border-b-0 lg:border-r dark:border-slate-800">
          <div className="border-b border-slate-200 px-4 py-3 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">Recent questions</div>
          <div className="max-h-[250px] overflow-y-auto lg:max-h-[620px]">
            {listLoading ? (
              <div className="space-y-2 p-3">{[1, 2, 3].map((item) => <div key={item} className="h-20 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />)}</div>
            ) : listError ? (
              <p className="p-4 text-sm text-red-600">{listError}</p>
            ) : items.length === 0 ? (
              <EmptyState icon={<Icon name="history" />} title="No questions yet" description="Ask a question to start your history." action={<Link to="/ask"><Badge tone="green">Ask a question</Badge></Link>} />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => (
                  <Link key={item.id} to={`/history/${item.id}`} className={`block px-4 py-3 transition-colors ${String(item.id) === id ? "bg-teal-50 dark:bg-teal-950/30" : "hover:bg-slate-50 dark:hover:bg-slate-800/50"}`}>
                    <p className="line-clamp-2 text-sm font-semibold">{item.question}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge tone={item.role === "HR" ? "red" : item.role === "IT" ? "sky" : item.role === "Finance" ? "green" : item.role === "Admin" ? "violet" : "slate"}>{item.role}</Badge>
                      <span className="text-xs text-slate-400">{formatDate(item.created_at)}</span>
                      {!item.answer_found && <span className="text-xs text-amber-600">No answer</span>}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </aside>

        <section className="min-w-0 p-5 sm:p-7">
          {!id && (
            <div className="flex h-full min-h-64 items-center justify-center text-center">
              <div>
                <Icon name="history" className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Select a question to view the saved answer.</p>
              </div>
            </div>
          )}
          {detailLoading && (
            <div className="space-y-4" aria-live="polite">
              <div className="h-7 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
              <div className="h-40 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            </div>
          )}
          {detailError && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">{detailError}</p>}
          {detail && (
            <div>
              <h2 className="text-xl font-semibold leading-snug sm:text-2xl">{detail.question}</h2>
              <p className="mt-2 text-xs text-slate-400">Asked {formatDate(detail.created_at)}</p>
              <div className="mt-6"><AnswerView item={detail} /></div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
