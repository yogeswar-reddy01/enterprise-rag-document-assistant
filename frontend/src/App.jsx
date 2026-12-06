import { Route, Routes } from "react-router-dom";
import Sidebar from "./components/Sidebar.jsx";
import { ErrorBanner } from "./ui.jsx";
import { useRole } from "./RoleContext.jsx";
import Landing from "./pages/Landing.jsx";
import Ask from "./pages/Ask.jsx";
import Upload from "./pages/Upload.jsx";
import Library from "./pages/Library.jsx";
import History from "./pages/History.jsx";

export default function App() {
  const { loading, error, role } = useRole();
  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-slate-950 dark:text-slate-100">
      <Sidebar />
      <div className="lg:pl-64">
        <main className="mx-auto min-h-screen max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          {loading && (
            <div className="mx-auto max-w-3xl space-y-4" aria-live="polite">
              <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="h-32 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
            </div>
          )}
          {error && <ErrorBanner message={error} />}
          {role && (
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/ask" element={<Ask />} />
              <Route path="/upload" element={<Upload />} />
              <Route path="/library" element={<Library />} />
              <Route path="/history" element={<History />} />
              <Route path="/history/:id" element={<History />} />
              <Route path="*" element={<p className="text-slate-600 dark:text-slate-400">Page not found.</p>} />
            </Routes>
          )}
        </main>
      </div>
    </div>
  );
}
