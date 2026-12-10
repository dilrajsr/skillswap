import { RotateCcwIcon } from "../../components/Icons";
import { Alert, PageHeader, Spinner, StatCard } from "../../components/ui";
import { useSocket } from "../../context/SocketContext";
import useFetch from "../../hooks/useFetch";

export default function AdminOverview() {
  const { sessionsVersion } = useSocket();
  const { data: stats, loading, error, reload } = useFetch("/admin/stats", sessionsVersion);

  return (
    <>
      <PageHeader eyebrow="Platform metrics" title="Platform overview" subtitle="Live numbers for the whole SkillSwap platform.">
        <button type="button" className="btn btn-secondary" onClick={reload}>
          <RotateCcwIcon size={15} />
          <span>Refresh</span>
        </button>
      </PageHeader>

      {loading && !stats && <Spinner label="Loading platform metrics..." />}
      <Alert>{error}</Alert>

      {stats && (
        <div className="space-y-8">
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Registered users" value={stats.users} to="/admin/users" linkText="Manage users" />
            <StatCard label="Teachers" value={stats.teachers} accent="text-on-surface" />
            <StatCard label="Learners" value={stats.learners} accent="text-on-surface" />
            <StatCard label="Online now" value={stats.onlineNow} hint="connected right now" accent="text-success" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Live sessions" value={stats.active} accent="text-success" to="/admin/sessions" linkText="View sessions" />
            <StatCard label="Pending proposals" value={stats.pending} accent="text-secondary" />
            <StatCard label="Completed sessions" value={stats.ended} accent="text-on-surface" />
            <StatCard label="Chat messages" value={stats.messages} accent="text-on-surface" />
          </div>
          {stats.suspended > 0 && <Alert type="warning">{stats.suspended} account(s) are currently suspended.</Alert>}
        </div>
      )}
    </>
  );
}
