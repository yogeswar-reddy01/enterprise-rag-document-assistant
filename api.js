const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, ""); // empty = same origin (Vite proxy in dev)

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(BASE + path, options);
  } catch {
    throw new Error("Cannot reach the server. Start the backend with: uvicorn main:app --reload");
  }
  if (!res.ok) throw new Error(await errorDetail(res));
  return res.json();
}

async function errorDetail(res) {
  try {
    const body = await res.json();
    if (typeof body.detail === "string") return body.detail;
    if (body.detail) return JSON.stringify(body.detail);
  } catch {
    /* not JSON */
  }
  return `Request failed (${res.status})`;
}

const qs = (params) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v != null && v !== "" && p.set(k, v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

export const getDepartments = () => request("/api/departments");
export const listDocuments = ({ department, role }) =>
  request(`/api/documents${qs({ department, role })}`);
export const deleteDocument = (id) => request(`/api/documents/${id}`, { method: "DELETE" });
export const ask = (question, role) =>
  request("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, role }),
  });
export const listHistory = (role) => request(`/api/history${qs({ role })}`);
export const getHistory = (id, role) => request(`/api/history/${id}${qs({ role })}`);

// XHR (not fetch) so we get upload progress. onProgress(percent, phase)
export function uploadDocument(file, department, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${BASE}/api/documents/upload`);
    xhr.upload.onprogress = (e) =>
      e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100), "uploading");
    xhr.upload.onload = () => onProgress?.(100, "processing"); // server now chunks + embeds
    xhr.onerror = () => reject(new Error("Cannot reach the server. Is the backend running?"));
    xhr.onload = () => {
      let body = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* ignore */
      }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(body);
      const d = body?.detail;
      reject(new Error(typeof d === "string" ? d : `Upload failed (${xhr.status})`));
    };
    const form = new FormData();
    form.append("file", file);
    form.append("department", department);
    xhr.send(form);
  });
}
