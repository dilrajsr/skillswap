import { useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage } from "../../api/client";
import { ChatIcon, DownloadIcon } from "../../components/Icons";
import { Alert, Badge, EmptyState, InlineConfirmButton, PageHeader, Spinner, StatusBadge, Table } from "../../components/ui";
import { useSocket } from "../../context/SocketContext";
import { useToast } from "../../context/ToastContext";
import useFetch from "../../hooks/useFetch";
import { formatDateTime } from "../../utils/format";

export default function AdminSessions() {
  const { notify } = useToast();
  const { sessionsVersion } = useSocket();
  const { data, loading, error, reload } = useFetch("/connections", sessionsVersion);
  const [status, setStatus] = useState("all");
  const [exporting, setExporting] = useState(false);

  const all = data || [];
  const shown = status === "all" ? all : all.filter((c) => c.status === status);

  async function handleDelete(connection) {
    try {
      await api.delete(`/connections/${connection.id}`);
      notify("Session deleted.", "success");
      reload();
    } catch (err) {
      notify(errorMessage(err), "error");
    }
  }

  // the token is in a header, so a plain <a href> can't download it:
  // fetch the file as a Blob, then click a temporary link (DOM)
  async function handleExport() {
    setExporting(true);
    try {
      const { data: blob } = await api.get("/admin/export/sessions.csv", { responseType: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `skillswap-sessions-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      notify(errorMessage(err, "Export failed."), "error");
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader title="Sessions & Chats" subtitle="Every session on the platform. Open one to read (and moderate) its chat.">
        <button className="btn btn-secondary" onClick={handleExport} disabled={exporting}>
          <DownloadIcon size={15} />
          <span>{exporting ? "Exporting..." : "Export CSV"}</span>
        </button>
      </PageHeader>

      <select className="input mb-6 w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
        <option value="all">All statuses</option>
        <option value="active">Active</option>
        <option value="pending">Waiting</option>
        <option value="ended">Completed</option>
        <option value="rejected">Rejected</option>
        <option value="cancelled">Cancelled</option>
      </select>

      {loading && !data && <Spinner />}
      <Alert>{error}</Alert>
      {data && shown.length === 0 && <EmptyState icon={<ChatIcon size={24} />} title="No sessions" />}

      {shown.length > 0 && (
        <Table head={["Tutor", "Learner", "Skill", "Format", "Status", "Started / Scheduled", "Actions"]}>
          {shown.map((connection) => (
            <tr key={connection.id}>
              <td className="px-4 py-3 font-semibold text-on-surface">{connection.teacherName}</td>
              <td className="px-4 py-3">{connection.learnerName}</td>
              <td className="px-4 py-3 font-semibold">{connection.skill}</td>
              <td className="px-4 py-3">
                <Badge tone="neutral">{connection.callMode === "audio" ? "Audio" : "Video"} · {connection.durationMinutes || 45}m</Badge>
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={connection.status} />
              </td>
              <td className="meta px-4 py-3 whitespace-nowrap">{formatDateTime(connection.scheduledFor || connection.startedAt || connection.requestedAt)}</td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-2">
                  <Link to={`/sessions/${connection.id}`} className="btn btn-secondary btn-sm">
                    View room
                  </Link>
                  <InlineConfirmButton
                    label="Delete"
                    prompt="Delete?"
                    confirmLabel="Yes"
                    className="btn btn-danger btn-sm"
                    onConfirm={() => handleDelete(connection)}
                  />
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
