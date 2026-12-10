import { useState } from "react";
import { Link } from "react-router-dom";
import { fileUrl } from "../api/client";
import { useAuth } from "../context/AuthContext";
import ConnectBox from "./ConnectBox";
import { CoinsIcon, VideoIcon } from "./Icons";
import { Avatar, Badge, SkillTags } from "./ui";

export default function TutorCard({ tutor, showVideo = false, showConnect = false, onSelectSkill, selectedSkill = "", busySession = null }) {
  const { user } = useAuth();
  const [pickedSkill, setPickedSkill] = useState(() => (tutor.teachSkills?.length === 1 ? tutor.teachSkills[0] : ""));
  const [videoOpen, setVideoOpen] = useState(false);

  const myGoals = (user?.learnSkills || []).map((s) => s.toLowerCase());
  const matchingGoals = (tutor.teachSkills || []).filter((s) => myGoals.includes(s.toLowerCase()));

  function handleChipSelect(skill) {
    if (showConnect) setPickedSkill(skill);
    if (onSelectSkill) onSelectSkill(skill);
  }

  return (
    <article className="card card-interactive flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <Avatar person={tutor} size={48} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-title-lg">{tutor.name}</h3>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Badge tone="neutral">
              <CoinsIcon size={12} className="text-secondary" />
              {tutor.coins}
            </Badge>
          </div>
        </div>
      </div>

      {tutor.bio && <p className="line-clamp-2 text-body-sm text-on-surface-variant">{tutor.bio}</p>}

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="eyebrow">Teaches</p>
          {matchingGoals.length > 0 && <span className="meta text-primary">Goal match</span>}
        </div>
        <SkillTags
          skills={tutor.teachSkills}
          onSelect={showConnect || onSelectSkill ? handleChipSelect : undefined}
          selectedSkill={showConnect ? pickedSkill : selectedSkill}
          highlightSkills={myGoals}
        />
      </div>

      {showVideo && tutor.videoUrl && (
        <div>
          <button
            type="button"
            onClick={() => setVideoOpen((v) => !v)}
            className="btn btn-ghost btn-sm -ml-2 text-primary"
            aria-expanded={videoOpen}
          >
            <VideoIcon size={14} />
            <span>{videoOpen ? "Hide intro video" : "Watch intro video"}</span>
          </button>
          {videoOpen && (
            <video className="mt-2 aspect-video w-full rounded-sm border border-outline-variant bg-black" controls preload="metadata" src={fileUrl(tutor.videoUrl)} />
          )}
        </div>
      )}

      <div className="mt-auto flex flex-col gap-2 border-t border-outline-variant pt-4">
        {showConnect && <ConnectBox tutor={tutor} selectedSkill={pickedSkill} onSkillChange={setPickedSkill} busySession={busySession} />}
        <Link to={`/tutors/${tutor.id}`} className="btn btn-secondary w-full">
          View profile
        </Link>
      </div>
    </article>
  );
}
