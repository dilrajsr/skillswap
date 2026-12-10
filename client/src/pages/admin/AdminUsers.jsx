import { useState } from "react";
import api, { errorMessage } from "../../api/client";
import { CoinsIcon, SearchIcon, UserIcon } from "../../components/Icons";
import { Alert, Avatar, Badge, EmptyState, InlineConfirmButton, ListRowSkeleton, PageHeader, Table } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import useFetch from "../../hooks/useFetch";
import { matchesSearch } from "../../utils/format";
import { ROLE_LABELS } from "../../utils/permissions";

export default function AdminUsers() {
  const { notify } = useToast();
  const { data: users, setData: setUsers, loading, error } = useFetch("/admin/users");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");
  const [busyId, setBusyId] = useState(null);

  const shown = (users || []).filter(
    (u) => (role === "all" || u.role === role) && (matchesSearch(u, [], query) || u.email.includes(query.trim().toLowerCase()))
  );

  async function toggleSuspend(person) {
    const suspend = !person.suspended;
    setBusyId(person.id);
    try {
      const { data } = await api.patch(`/admin/users/${person.id}/suspend`, { suspended: suspend });
      setUsers((list) => list.map((u) => (u.id === person.id ? { ...u, ...data, online: suspend ? false : u.online } : u)));
      notify(`${person.name} was ${suspend ? "suspended" : "restored"}.`, "success");
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(person) {
    setBusyId(person.id);
    try {
      await api.delete(`/admin/users/${person.id}`);
      setUsers((list) => list.filter((u) => u.id !== person.id));
      notify(`${person.name} was deleted.`, "success");
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader eyebrow="Account moderation" title="Users" subtitle="Suspend, restore, or delete teacher and learner accounts." />

      <div className="mb-6 flex flex-wrap gap-3 rounded-md border border-outline-variant bg-surface-container-low p-4">
        <div className="relative min-w-56 flex-1">
          <SearchIcon size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-on-surface-variant" />
          <input
            type="search"
            className="input pl-10"
            placeholder="Search name or email..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search users"
          />
        </div>
        <select className="input w-auto" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by role">
          <option value="all">All roles</option>
          <option value="teacher">Teachers</option>
          <option value="learner">Learners</option>
        </select>
      </div>

      {loading && <ListRowSkeleton count={4} />}
      <Alert>{error}</Alert>
      {users && shown.length === 0 && <EmptyState icon={<UserIcon size={24} />} title="No users found" />}

      {shown.length > 0 && (
        <Table head={["User", "Email", "Role", "Coins", "Status", "Actions"]}>
          {shown.map((person) => (
            <tr key={person.id} className={person.suspended ? "bg-error-container/35" : "hover:bg-surface-container-low"}>
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Avatar person={person} size={32} />
                    {person.online && (
                      <span
                        className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-success ring-2 ring-surface-container-lowest"
                        title="Online"
                      />
                    )}
                  </div>
                  <span className="font-semibold text-on-surface">{person.name}</span>
                </div>
              </td>
              <td className="px-4 py-3 text-on-surface-variant">{person.email}</td>
              <td className="px-4 py-3">
                <Badge>{ROLE_LABELS[person.role]}</Badge>
              </td>
              <td className="px-4 py-3 font-mono font-semibold tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <CoinsIcon size={13} className="text-secondary" />
                  {person.coins}
                </span>
              </td>
              <td className="px-4 py-3">
                {person.suspended ? <Badge tone="error">Suspended</Badge> : <Badge tone="success">Active</Badge>}
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-2">
                  {person.suspended ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyId === person.id}
                      onClick={() => toggleSuspend(person)}
                    >
                      Restore
                    </button>
                  ) : (
                    <InlineConfirmButton
                      label="Suspend"
                      prompt="Suspend user?"
                      confirmLabel="Yes"
                      className="btn btn-secondary btn-sm"
                      disabled={busyId === person.id}
                      onConfirm={() => toggleSuspend(person)}
                    />
                  )}
                  <InlineConfirmButton
                    label="Delete"
                    prompt="Delete?"
                    confirmLabel="Yes"
                    className="btn btn-danger btn-sm"
                    disabled={busyId === person.id}
                    onConfirm={() => handleDelete(person)}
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
