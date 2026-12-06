import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { deleteDocument, listDocuments } from "../api";
import { useRole } from "../RoleContext.jsx";
import { Badge, Button, Card, EmptyState, Icon, useToast } from "../components/Common.jsx";
import { formatDate } from "../ui.jsx";

const departmentTone = (department) => (
  department === "HR" ? "red"
    : department === "IT" ? "sky"
      : department === "Finance" ? "green"
        : department === "Admin" ? "violet"
          : "slate"
);

export default function Library() {
  const { role, allowedDepartments } = useRole();
  const { notify } = useToast();
  const [department, setDepartment] = useState("All");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("grid");
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [confirmDocument, setConfirmDocument] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const activeDepartment = department === "All" || allowedDepartments.includes(department) ? department : "All";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listDocuments({
        department: activeDepartment === "All" ? null : activeDepartment,
        role,
      });
      setDocuments(result);
    } catch (loadError) {
      setError(loadError.message);
      notify(loadError.message, "error");
    } finally {
      setLoading(false);
    }
  }, [activeDepartment, role, notify]);

  useEffect(() => {
    load();
  }, [load]);

  async function removeDocument(documentId) {
    setDeletingId(documentId);
    try {
      await deleteDocument(documentId);
      setDocuments((current) => current.filter((document) => document.id !== documentId));
      setConfirmDocument(null);
      notify("Document deleted");
    } catch (deleteError) {
      setError(deleteError.message);
      notify(deleteError.message, "error");
    } finally {
      setDeletingId(null);
    }
  }

  const filteredDocuments = documents.filter((document) =>
    document.filename.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Knowledge base</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Document library</h1>
        </div>
        <Badge>{role}</Badge>
      </div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1 sm:max-w-sm">
          <span className="sr-only">Search documents</span>
          <Icon name="search" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search documents" className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none placeholder:text-slate-400 dark:border-slate-800 dark:bg-slate-900" />
        </label>
        <div className="flex flex-wrap gap-2">
          {["All", ...allowedDepartments].map((item) => (
            <button key={item} type="button" onClick={() => setDepartment(item)} className={`h-9 rounded-full px-3 text-xs font-semibold transition-colors ${activeDepartment === item ? "bg-ink text-white dark:bg-slate-100 dark:text-slate-950" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"}`}>
              {item}
            </button>
          ))}
        </div>
        <div className="ml-auto flex rounded-lg border border-slate-200 p-1 dark:border-slate-800">
          <button type="button" onClick={() => setView("grid")} aria-label="Grid view" className={`flex h-8 w-8 items-center justify-center rounded-md ${view === "grid" ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white" : "text-slate-400"}`}>
            <Icon name="grid" className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setView("table")} aria-label="Table view" className={`flex h-8 w-8 items-center justify-center rounded-md ${view === "table" ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white" : "text-slate-400"}`}>
            <Icon name="table" className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className={view === "grid" ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3" : "space-y-2"}>
          {[1, 2, 3].map((item) => <div key={item} className="h-40 animate-pulse rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900" />)}
        </div>
      ) : error ? (
        <EmptyState icon={<Icon name="close" />} title="Could not load documents" description={error} action={<Button onClick={load}>Try again</Button>} />
      ) : filteredDocuments.length === 0 ? (
        <EmptyState icon={<Icon name="library" />} title="No documents found" description="Upload a document or change the current filter." action={<Link to="/upload"><Button>Upload documents</Button></Link>} />
      ) : view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredDocuments.map((document) => (
            <Card key={document.id} className="p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <Icon name="file" className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold" title={document.filename}>{document.filename}</p>
                  <p className="mt-1 text-xs uppercase text-slate-400">{document.file_type} · {document.chunk_count} passages</p>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between gap-2">
                <Badge tone={departmentTone(document.department)}>{document.department}</Badge>
                <button type="button" onClick={() => setConfirmDocument(document)} aria-label={`Delete ${document.filename}`} className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950">
                  <Icon name="trash" className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-xs text-slate-400">Uploaded {formatDate(document.upload_date)}</p>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <tr><th className="px-4 py-3 font-medium">Document</th><th className="px-4 py-3 font-medium">Department</th><th className="px-4 py-3 font-medium">Type</th><th className="px-4 py-3 font-medium">Uploaded</th><th className="px-4 py-3"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredDocuments.map((document) => (
                  <tr key={document.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3"><div className="flex items-center gap-3"><Icon name="file" className="h-4 w-4 text-slate-400" /><span className="font-medium">{document.filename}</span></div></td>
                    <td className="px-4 py-3"><Badge tone={departmentTone(document.department)}>{document.department}</Badge></td>
                    <td className="px-4 py-3 uppercase text-slate-500">{document.file_type}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(document.upload_date)}</td>
                    <td className="px-4 py-3 text-right"><button type="button" onClick={() => setConfirmDocument(document)} aria-label={`Delete ${document.filename}`} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"><Icon name="trash" className="h-4 w-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {confirmDocument && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/40 p-4" role="dialog" aria-modal="true" aria-labelledby="delete-title">
          <Card className="w-full max-w-md p-5">
            <h2 id="delete-title" className="text-lg font-semibold">Delete document?</h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{confirmDocument.filename} and its indexed passages will be removed.</p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmDocument(null)}>Cancel</Button>
              <Button variant="danger" onClick={() => removeDocument(confirmDocument.id)} disabled={deletingId === confirmDocument.id}>{deletingId === confirmDocument.id ? "Deleting" : "Delete"}</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
