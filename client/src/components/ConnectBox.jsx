import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import ArrangeSessionForm from "./ArrangeSessionForm";
import { ArrowRightIcon } from "./Icons";

// Learner session request box (used on TutorCard and TutorProfile).
export default function ConnectBox({ tutor, selectedSkill, onSkillChange, busySession, expanded = false }) {
  const { user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [internalSkill, setInternalSkill] = useState(() => (tutor.teachSkills?.length === 1 ? tutor.teachSkills[0] : ""));
  const [sending, setSending] = useState(false);

  const skill = selectedSkill !== undefined ? selectedSkill : internalSkill;
  const setSkill = onSkillChange || setInternalSkill;

  useEffect(() => {
    if (selectedSkill === undefined && tutor.teachSkills?.length === 1 && !internalSkill) {
      setInternalSkill(tutor.teachSkills[0]);
    }
  }, [tutor.teachSkills, selectedSkill, internalSkill]);

  if (!user) {
    return (
      <Link to="/login" className="btn btn-primary w-full">
        Log in to arrange a session
      </Link>
    );
  }
  // teachers invite learners from Find Students instead; admins don't take part in sessions
  if (user.role !== "learner") return null;

  if (busySession) {
    const isThisTutor = busySession.teacherId === tutor.id;
    return (
      <Link to={busySession.status === "active" ? `/sessions/${busySession.id}` : "/live"} className="btn btn-secondary w-full">
        <span>
          {busySession.status === "active"
            ? isThisTutor
              ? "In study room with this tutor"
              : "Active session in progress"
            : isThisTutor
              ? `Pending (${busySession.skill})`
              : "View pending request"}
        </span>
        <ArrowRightIcon size={14} />
      </Link>
    );
  }

  async function handleSubmit(payload) {
    if (!payload.skill) {
      notify("Please choose a skill first.", "error");
      return;
    }
    setSending(true);
    try {
      await api.post("/connections", {
        tutorId: tutor.id,
        ...payload,
      });
      notify(`Session proposal sent to ${tutor.name}.`, "success");
      navigate("/live");
    } catch (err) {
      notify(errorMessage(err, "Could not arrange the session."), "error");
      if (err.response?.data?.busy) navigate("/live");
    } finally {
      setSending(false);
    }
  }

  return (
    <ArrangeSessionForm
      skills={tutor.teachSkills}
      skill={skill}
      onSkillChange={setSkill}
      onSubmit={handleSubmit}
      busy={sending}
      compact={!expanded}
      submitLabel="Send session request"
    />
  );
}
