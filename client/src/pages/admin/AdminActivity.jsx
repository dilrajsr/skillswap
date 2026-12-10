import { useMemo, useState } from "react";
import { NotebookIcon, RotateCcwIcon, SearchIcon } from "../../components/Icons";
import { Alert, EmptyState, ListRowSkeleton, PageHeader } from "../../components/ui";
import { useSocket } from "../../context/SocketContext";
import useFetch from "../../hooks/useFetch";

// lines look like: [2026-12-06T08:00:00.000Z] Leo requested Python from Tina
const LINE = /^\[(.+?)\] (.*)$/;

export default function AdminActivity() {
  const { sessionsVersion } = useSocket();
  const { data: lines, loading, error, reload } = useFetch("/admin/activity", sessionsVersion);
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = lines || [];
    if (!q) return list;
    return list.filter((line) => line.toLowerCase().includes(q));
  }, [lines, query]);

  return (
    <>
      <PageHeader eyebrow="Audit stream" title="Activity log" subtitle="The latest 100 events written to logs/activity.log on the server.">
        <button type="button" className="btn btn-secondary" onClick={reload}>
          <RotateCcwIcon size={15} />
          <span>Refresh</span>
        </button>
      </PageHeader>

      <div className="relative mb-6">
        <SearchIcon size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-on-surface-variant" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter activity log..."
          className="input pl-10"
          aria-label="Filter activity log"
        />
      </div>

      {loading && !lines && <ListRowSkeleton count={4} />}
      <Alert>{error}</Alert>
      {lines && shown.length === 0 && <EmptyState icon={<NotebookIcon size={24} />} title={lines.length ? "No matching events" : "Nothing logged yet"} />}

      {shown.length > 0 && (
        <ol className="divide-y divide-outline-variant overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest font-mono text-body-sm">
          {shown.map((line, index) => {
            const [, time, text] = line.match(LINE) || [null, "", line];
            return (
              <li key={index} className="flex flex-wrap gap-x-4 px-4 py-2.5 hover:bg-surface-container-low">
                <time className="text-on-surface-variant">{time ? new Date(time).toLocaleString() : ""}</time>
                <span className="text-on-surface">{text}</span>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
