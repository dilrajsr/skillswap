import { useMemo, useState } from "react";
import { AwardIcon, CoinsIcon, SearchIcon } from "../components/Icons";
import { Alert, Avatar, Container, EmptyState, PageHeader, Spinner, StatCard, Table } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import useFetch from "../hooks/useFetch";
import { COINS } from "../utils/permissions";

const TIERS = [
  { name: "Apprentice", min: 0 },
  { name: "Contributor", min: 40 },
  { name: "Study Partner", min: 120 },
  { name: "Mentor", min: 250 },
  { name: "Library Fellow", min: 500 },
];

function getTier(coins) {
  let current = TIERS[0];
  let next = TIERS[1];
  for (let i = 0; i < TIERS.length; i++) {
    if (coins >= TIERS[i].min) {
      current = TIERS[i];
      next = TIERS[i + 1] || null;
    }
  }
  return { current, next };
}

function RankBadge({ rank }) {
  if (rank === 1) return <span className="chip border-warning/40 bg-warning-container text-on-warning-container">#1</span>;
  if (rank === 2) return <span className="chip chip-teach">#2</span>;
  if (rank === 3) return <span className="chip chip-learn">#3</span>;
  return <span className="meta">#{rank}</span>;
}

function Leaderboard({ title, people, user, empty }) {
  return (
    <section>
      <h2 className="mb-4 font-display text-headline-sm">{title}</h2>
      {people.length === 0 ? (
        <EmptyState title={empty} />
      ) : (
        <Table head={["Rank", "Member", "Coins"]}>
          {people.map((person, index) => {
            const me = person.id === user.id;
            return (
              <tr key={person.id} className={me ? "bg-primary-container/35 font-semibold" : "hover:bg-surface-container-low"}>
                <td className="w-20 px-4 py-3">
                  <RankBadge rank={index + 1} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar person={person} size={32} />
                    <span>{person.name}</span>
                    {me && <span className="meta text-primary">(you)</span>}
                  </div>
                </td>
                <td className="px-4 py-3 font-mono font-semibold tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <CoinsIcon size={14} className="text-secondary" />
                    {person.coins}
                  </span>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
    </section>
  );
}

export default function Coins() {
  const { user } = useAuth();
  const { data, loading, error } = useFetch("/leaderboard");
  const [logQuery, setLogQuery] = useState("");
  const board = data || { tutors: [], learners: [] };

  const myBoard = user.role === "teacher" ? board.tutors : board.learners;
  const myRank = myBoard.findIndex((p) => p.id === user.id) + 1;
  const isAdmin = user.role === "admin";
  const { current, next } = getTier(user.coins || 0);
  const tierPct = next ? Math.min(100, Math.round(((user.coins - current.min) / (next.min - current.min)) * 100)) : 100;

  const filteredHistory = useMemo(() => {
    const q = logQuery.trim().toLowerCase();
    const list = (user.coinHistory || []).toReversed();
    if (!q) return list;
    return list.filter((entry) => entry.desc.toLowerCase().includes(q) || entry.date.toLowerCase().includes(q));
  }, [user.coinHistory, logQuery]);

  return (
    <Container>
      <PageHeader
        eyebrow="Recognition & milestones"
        title={isAdmin ? "Leaderboard" : "Coins & ranking"}
        subtitle={`Skill Coins are earned by completing 1-to-1 sessions: teachers earn ${COINS.teaching} per session taught, learners earn ${COINS.attending} per session attended.`}
      />

      {!isAdmin && (
        <>
          <div className="mb-8 grid gap-5 sm:grid-cols-3">
            <StatCard label="Current balance" value={user.coins} hint="Skill Coins earned" accent="text-secondary" />
            <StatCard label={user.role === "teacher" ? "Tutor rank" : "Learner rank"} value={myRank ? `#${myRank}` : "-"} hint="Leaderboard standing" />
            <StatCard label="Study tier" value={current.name} hint={next ? `${next.min - user.coins} coins to ${next.name}` : "Highest tier reached"} accent="text-primary" />
          </div>

          <section className="card mb-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AwardIcon size={18} className="text-primary" />
                <div>
                  <p className="text-title-md text-on-surface">
                    Current milestone: <span className="text-primary">{current.name}</span>
                  </p>
                  <p className="text-body-sm text-on-surface-variant">
                    {next
                      ? `Earn ${next.min - user.coins} more coins (${Math.ceil((next.min - user.coins) / (user.role === "teacher" ? COINS.teaching : COINS.attending))} session(s)) to reach ${next.name}.`
                      : "You have unlocked the highest community milestone."}
                  </p>
                </div>
              </div>
              <span className="meta">{tierPct}%</span>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-container-high">
              <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${tierPct}%` }} />
            </div>
          </section>
        </>
      )}

      {loading && <Spinner label="Loading leaderboard..." />}
      <Alert>{error}</Alert>

      <div className="grid gap-10 lg:grid-cols-2">
        <Leaderboard title="Tutor leaderboard" people={board.tutors} user={user} empty="No tutors yet." />
        <Leaderboard title="Learner leaderboard" people={board.learners} user={user} empty="No learners yet." />
      </div>

      {!isAdmin && (
        <section className="mt-12">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-headline-sm">Coin activity log</h2>
              <p className="text-body-sm text-on-surface-variant">
                Total earned: <strong className="text-on-surface">{user.coinHistory.reduce((sum, entry) => sum + entry.amount, 0)} coins</strong> over {user.coinHistory.length} session(s)
              </p>
            </div>
            {user.coinHistory.length > 0 && (
              <div className="relative w-full sm:w-64">
                <SearchIcon size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-on-surface-variant" />
                <input
                  type="search"
                  value={logQuery}
                  onChange={(e) => setLogQuery(e.target.value)}
                  placeholder="Search coin log..."
                  className="input pl-9"
                  aria-label="Search coin activity log"
                />
              </div>
            )}
          </div>
          {user.coinHistory.length === 0 ? (
            <EmptyState icon={<CoinsIcon size={24} />} title="No coin activity yet">
              Complete a 1-to-1 session to earn your first coins.
            </EmptyState>
          ) : filteredHistory.length === 0 ? (
            <EmptyState title="No matching log entries">Try another search term.</EmptyState>
          ) : (
            <Table head={["Description", "Amount", "Date"]}>
              {filteredHistory.map((entry, index) => (
                <tr key={index} className="hover:bg-surface-container-low">
                  <td className="px-4 py-3">{entry.desc}</td>
                  <td className="px-4 py-3 font-mono font-medium text-success tabular-nums">+{entry.amount}</td>
                  <td className="meta px-4 py-3">{entry.date}</td>
                </tr>
              ))}
            </Table>
          )}
        </section>
      )}
    </Container>
  );
}
