import { useRef, useState } from "react";
import { uploadDocument } from "../api";
import { useRole } from "../RoleContext.jsx";
import { Badge, Button, Card, Icon, useToast } from "../components/Common.jsx";

const EXTENSIONS = [".pdf", ".docx", ".txt"];
const MAX_MB = 20;
let nextId = 1;

export default function Upload() {
  const { role, allowedDepartments } = useRole();
  const { notify } = useToast();
  const [department, setDepartment] = useState("");
  const [items, setItems] = useState([]);
  const [rejected, setRejected] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  const selectedDepartment = allowedDepartments.includes(department) ? department : allowedDepartments[0] ?? "";
  const pending = items.filter((item) => item.status === "queued" || item.status === "error");

  function patchItem(id, changes) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...changes } : item));
  }

  function addFiles(fileList) {
    const rejectedFiles = [];
    const acceptedFiles = [];
    for (const file of fileList) {
      const extension = "." + file.name.split(".").pop().toLowerCase();
      if (!EXTENSIONS.includes(extension)) rejectedFiles.push(`${file.name}: only PDF, DOCX, and TXT files are supported.`);
      else if (file.size === 0) rejectedFiles.push(`${file.name}: the file is empty.`);
      else if (file.size > MAX_MB * 1024 * 1024) rejectedFiles.push(`${file.name}: larger than ${MAX_MB} MB.`);
      else acceptedFiles.push({ id: nextId++, file, status: "queued", progress: 0 });
    }
    setRejected(rejectedFiles);
    setItems((current) => [...current, ...acceptedFiles]);
  }

  async function uploadAll() {
    setBusy(true);
    let successCount = 0;
    for (const item of pending) {
      patchItem(item.id, { status: "uploading", progress: 0, message: null, department: selectedDepartment });
      try {
        const document = await uploadDocument(item.file, selectedDepartment, (progress, phase) =>
          patchItem(item.id, { progress, status: phase })
        );
        patchItem(item.id, { status: "done", document });
        successCount += 1;
      } catch (uploadError) {
        patchItem(item.id, { status: "error", message: uploadError.message });
        notify(uploadError.message, "error");
      }
    }
    setBusy(false);
    if (successCount) notify(`${successCount} document${successCount === 1 ? "" : "s"} indexed successfully`);
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Knowledge base</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Upload documents</h1>
        </div>
        <Badge>{role}</Badge>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label htmlFor="department" className="text-sm font-medium">Department</label>
        <select id="department" value={selectedDepartment} onChange={(event) => setDepartment(event.target.value)} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-800 dark:bg-slate-900">
          {allowedDepartments.map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>

      <Card
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && inputRef.current?.click()}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files); }}
        className={`cursor-pointer border-2 border-dashed px-6 py-12 text-center transition-colors ${dragging ? "border-accent bg-teal-50 dark:bg-teal-950/30" : "border-slate-300 bg-slate-50/50 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900"}`}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white text-accent shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
          <Icon name="upload" className="h-6 w-6" />
        </div>
        <p className="mt-4 text-base font-semibold">Drop files here, or click to browse</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">PDF, DOCX, or TXT · up to {MAX_MB} MB each</p>
        <input ref={inputRef} type="file" multiple hidden accept=".pdf,.docx,.txt" onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }} />
      </Card>

      {rejected.length > 0 && (
        <div role="alert" className="mt-3 space-y-1 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {rejected.map((message) => <p key={message}>{message}</p>)}
        </div>
      )}

      {items.length > 0 && (
        <div className="mt-5">
          <Card className="divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800">
                  {item.status === "done" ? <Icon name="check" className="h-5 w-5 text-emerald-600" /> : <Icon name="file" className="h-5 w-5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.file.name}</p>
                  {item.status === "queued" && <p className="mt-1 text-xs text-slate-400">Ready to upload</p>}
                  {item.status === "uploading" && (
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-accent transition-all" style={{ width: `${item.progress}%` }} /></div>
                      <span className="text-xs text-slate-500">{item.progress}%</span>
                    </div>
                  )}
                  {item.status === "processing" && <p className="mt-1 text-xs text-slate-500">Reading and indexing</p>}
                  {item.status === "done" && <p className="mt-1 text-xs text-emerald-600">Indexed into {item.document.chunk_count} passages</p>}
                  {item.status === "error" && <p className="mt-1 text-xs text-red-600">{item.message}</p>}
                </div>
                {item.status === "queued" && <button type="button" onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))} aria-label={`Remove ${item.file.name}`} className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><Icon name="close" className="h-4 w-4" /></button>}
              </div>
            ))}
          </Card>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button onClick={uploadAll} disabled={busy || pending.length === 0}>{busy ? "Uploading" : `Upload ${pending.length} ${pending.length === 1 ? "file" : "files"}`}</Button>
            {items.some((item) => item.status === "done") && !busy && <Button variant="ghost" onClick={() => setItems((current) => current.filter((item) => item.status !== "done"))}>Clear finished</Button>}
          </div>
        </div>
      )}
    </div>
  );
}
