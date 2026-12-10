import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fileUrl } from "../api/client";
import ConnectBox from "../components/ConnectBox";
import { ArrowLeftIcon, CoinsIcon, VideoIcon } from "../components/Icons";
import { Alert, Avatar, Badge, Container, CopyButton, SkillTags, Spinner } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import useFetch from "../hooks/useFetch";

// /tutors/:id - full tutor profile with integrated date/time & video/audio arrangement
export default function TutorProfile() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: tutor, loading, error } = useFetch(`/tutors/${encodeURIComponent(id)}`);
  const [selectedSkill, setSelectedSkill] = useState("");

  // this page is public; only learners can open Find Tutor, everyone else goes back to the home page's tutor list
  const allTutorsPath = user?.role === "learner" ? "/find-tutor" : "/";

  if (loading) return <Spinner label="Loading tutor profile..." />;
  if (error || !tutor) {
    return (
      <Container className="max-w-xl">
        <Alert>{error || "Tutor not found."}</Alert>
        <Link to={allTutorsPath} className="btn btn-secondary mt-4">
          <ArrowLeftIcon size={15} />
          <span>All tutors</span>
        </Link>
      </Container>
    );
  }

  return (
    <Container className="max-w-3xl">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link to={allTutorsPath} className="btn btn-ghost btn-sm -ml-2">
          <ArrowLeftIcon size={15} />
          <span>All tutors</span>
        </Link>
        <CopyButton text={window.location.href} label="Share profile" copiedLabel="Link copied" />
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center gap-5">
          <Avatar person={tutor} size={96} />
          <div>
            <h1 className="text-headline-lg">{tutor.name}</h1>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge>Tutor</Badge>
              <Badge tone="warning">
                <CoinsIcon size={13} />
                {tutor.coins} coins earned teaching
              </Badge>
            </div>
          </div>
        </div>

        <div className="mt-8">
          {tutor.videoUrl ? (
            <video className="aspect-video w-full rounded-md border border-outline-variant bg-black" controls preload="metadata" src={fileUrl(tutor.videoUrl)} />
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-outline-variant bg-surface-container-low p-8 text-center text-on-surface-variant">
              <VideoIcon size={22} />
              <p className="text-body-sm">This tutor hasn&rsquo;t uploaded an introduction video yet.</p>
            </div>
          )}
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="eyebrow">Can teach</h2>
              {tutor.teachSkills?.length > 0 && <span className="meta">Click a skill to select</span>}
            </div>
            <SkillTags skills={tutor.teachSkills} selectedSkill={selectedSkill} onSelect={setSelectedSkill} />
          </div>
          <div>
            <h2 className="mb-2 eyebrow">About</h2>
            <p className="text-body-sm leading-relaxed text-on-surface-variant">{tutor.bio || "This tutor hasn't written a bio yet."}</p>
          </div>
        </div>

        <div className="mt-8 border-t border-outline-variant pt-6">
          <h2 className="mb-3 font-display text-headline-sm">Arrange a 1-to-1 session</h2>
          <ConnectBox tutor={tutor} selectedSkill={selectedSkill} onSkillChange={setSelectedSkill} expanded />
        </div>
      </div>
    </Container>
  );
}
