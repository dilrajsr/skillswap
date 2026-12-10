import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage, fileUrl } from "../api/client";
import { ArrowRightIcon, XIcon } from "../components/Icons";
import { Alert, Avatar, Container, InlineConfirmButton, PageHeader } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { can, ROLE_LABELS } from "../utils/permissions";

const formatSize = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

// one upload form (picture or video): choose or drop a file, see a local preview, upload with progress
function UploadForm({ title, help, field, url, accept, maxMB, chooseLabel, preview, onUploaded, children }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const inputRef = useRef(null);
  const inputId = `upload-${field}`;

  // a local preview of the chosen file (and free the memory when it changes)
  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  function clearFile() {
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function pick(chosen) {
    setMessage({ type: "", text: "" });
    clearFile();
    if (!chosen) return;
    if (!accept.split(",").includes(chosen.type)) {
      setMessage({ type: "error", text: "This file type is not allowed." });
      return;
    }
    if (chosen.size > maxMB * 1024 * 1024) {
      setMessage({ type: "error", text: `The file is bigger than ${maxMB} MB.` });
      return;
    }
    setFile(chosen);
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    if (progress > 0) return;
    pick(event.dataTransfer.files[0]);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!file) {
      setMessage({ type: "error", text: "Please choose a file first." });
      return;
    }
    const formData = new FormData();
    formData.append(field, file);
    try {
      const { data } = await api.post(url, formData, {
        onUploadProgress: (e) => e.total && setProgress(Math.round((e.loaded / e.total) * 100)),
      });
      onUploaded(data);
      clearFile();
      setMessage({ type: "success", text: "Uploaded. Your profile now uses the new file." });
    } catch (err) {
      setMessage({ type: "error", text: errorMessage(err, "Upload failed.") });
    } finally {
      setProgress(0);
    }
  }

  const uploading = progress > 0;

  return (
    <form
      onSubmit={handleSubmit}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setDragging(false)}
      onDrop={handleDrop}
      className={`card transition-[border-color,background-color] duration-200 ease-surface-enter ${dragging ? "border-primary bg-primary-container/30" : ""}`}
    >
      <h2 className="text-headline-sm">{title}</h2>
      <p className="mt-1 mb-5 text-body-sm text-on-surface-variant">{help}</p>

      {preview({ previewUrl, file })}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <input ref={inputRef} id={inputId} type="file" accept={accept} onChange={(e) => pick(e.target.files[0])} className="sr-only" disabled={uploading} />
        <label htmlFor={inputId} className={`btn btn-secondary cursor-pointer ${uploading ? "pointer-events-none opacity-50" : ""}`}>
          {file ? "Choose another" : chooseLabel}
        </label>
        {file ? (
          <span className="chip max-w-full gap-2 py-1">
            <span className="truncate">{file.name}</span>
            <span className="text-on-surface-variant">{formatSize(file.size)}</span>
            {!uploading && (
              <button type="button" onClick={clearFile} className="-mr-0.5 rounded-xs px-1 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface" aria-label="Remove chosen file">
                <XIcon size={12} />
              </button>
            )}
          </span>
        ) : (
          <span className="meta">or drop a file here</span>
        )}
      </div>

      {uploading && (
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-container-high" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${progress}%` }} />
        </div>
      )}
      <Alert type={message.type || "info"} className="mt-4">
        {message.text}
      </Alert>
      <div className="mt-5 flex flex-wrap gap-2 border-t border-outline-variant pt-5">
        <button className="btn btn-primary" disabled={!file || uploading}>
          {uploading ? `Uploading ${progress}%` : "Upload"}
        </button>
        {children}
      </div>
    </form>
  );
}

// the picture preview: what is saved now, next to the new (unsaved) choice
function PicturePreview({ user, previewUrl }) {
  return (
    <div className="flex flex-wrap items-center gap-6 rounded-md border border-outline-variant bg-surface-container-low p-5">
      <figure className="flex flex-col items-center gap-2">
        <Avatar person={user} size={previewUrl ? 88 : 112} className={previewUrl ? "opacity-60" : ""} />
        <figcaption className="eyebrow">Current</figcaption>
      </figure>
      {previewUrl ? (
        <>
          <span className="font-mono text-headline-sm text-outline" aria-hidden="true">
            &rarr;
          </span>
          <figure className="flex flex-col items-center gap-2">
            <img src={previewUrl} alt="New profile picture preview" className="size-28 rounded-full border-2 border-primary object-cover ring-4 ring-primary-container" />
            <figcaption className="eyebrow text-primary">New &middot; not saved</figcaption>
          </figure>
        </>
      ) : (
        <p className="max-w-xs text-body-sm text-on-surface-variant">
          Pick a clear photo of your face. It&rsquo;s shown in a circle, so keep yourself near the middle.
        </p>
      )}
    </div>
  );
}

export default function Profile() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ name: user.name, bio: user.bio || "" });
  const [status, setStatus] = useState({ type: "", text: "" });
  const [saving, setSaving] = useState(false);

  const isTeacher = user.role === "teacher";
  const isDirty = form.name.trim() !== user.name || form.bio.trim() !== (user.bio || "");

  async function handleSave(event) {
    event.preventDefault();
    if (!form.name.trim()) {
      setStatus({ type: "error", text: "Name cannot be empty." });
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.put("/profile", { name: form.name.trim(), bio: form.bio.trim() });
      setUser(data);
      setStatus({ type: "success", text: "Profile saved." });
    } catch (err) {
      setStatus({ type: "error", text: errorMessage(err, "Could not save the profile.") });
    } finally {
      setSaving(false);
    }
  }

  async function removeVideo() {
    try {
      const { data } = await api.delete("/profile/video");
      setUser(data);
      setStatus({ type: "info", text: "Introduction video removed." });
    } catch (err) {
      setStatus({ type: "error", text: errorMessage(err, "Could not remove the video.") });
    }
  }

  return (
    <Container className="max-w-3xl">
      <PageHeader eyebrow="Public identity" title="Edit profile" subtitle={`Editing your ${ROLE_LABELS[user.role]} profile`}>
        <div className="flex flex-wrap gap-2">
          <Link to="/skills" className="btn btn-secondary btn-sm">
            {isTeacher ? "Manage teaching skills" : "Manage learning goals"}
          </Link>
          {isTeacher && (
            <Link to={`/tutors/${user.id}`} className="btn btn-primary btn-sm">
              <span>View public profile</span>
              <ArrowRightIcon size={14} />
            </Link>
          )}
        </div>
      </PageHeader>

      <div className="space-y-6">
        <form onSubmit={handleSave} className="card">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-headline-sm">Basic details</h2>
            {isDirty && <span className="chip border-warning/40 bg-warning-container text-on-warning-container">Unsaved changes</span>}
          </div>
          <div className="mb-4">
            <label htmlFor="name" className="label">Full name</label>
            <input
              id="name"
              className="input"
              maxLength={60}
              value={form.name}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value });
                setStatus({ type: "", text: "" });
              }}
            />
          </div>
          <div className="mb-4">
            <label htmlFor="email" className="label">Email address (read-only)</label>
            <input id="email" className="input" value={user.email} disabled />
          </div>
          <div className="mb-4">
            <label htmlFor="bio" className="label">About me &amp; experience</label>
            <textarea
              id="bio"
              rows={4}
              maxLength={500}
              className="input"
              placeholder="Share your study focus, career background, and what makes a great 1-to-1 session with you..."
              value={form.bio}
              onChange={(e) => {
                setForm({ ...form, bio: e.target.value });
                setStatus({ type: "", text: "" });
              }}
            />
            <p className="meta mt-1 text-right">{form.bio.length}/500</p>
          </div>
          <Alert type={status.type || "info"} className="mb-4">
            {status.text}
          </Alert>
          <button className="btn btn-primary" disabled={saving || !isDirty}>
            {saving ? "Saving..." : isDirty ? "Save changes" : "Saved"}
          </button>
        </form>

        <UploadForm
          title="Profile picture"
          help="PNG or JPEG, max 15 MB."
          field="picture"
          url="/profile/picture"
          accept="image/png,image/jpeg"
          maxMB={15}
          chooseLabel="Choose a picture"
          onUploaded={setUser}
          preview={({ previewUrl }) => <PicturePreview user={user} previewUrl={previewUrl} />}
        />

        {can(user, "video:upload") && (
          <UploadForm
            title="Introduction video"
            help="Learners can watch it on your tutor profile. MP4 or WebM, max 50 MB."
            field="video"
            url="/profile/video"
            accept="video/mp4,video/webm"
            maxMB={50}
            chooseLabel="Choose a video"
            onUploaded={setUser}
            preview={({ previewUrl }) =>
              previewUrl || user.videoUrl ? (
                <video className="aspect-video w-full rounded-md bg-black" controls preload="metadata" src={previewUrl || fileUrl(user.videoUrl)} />
              ) : (
                <p className="rounded-md border border-dashed border-outline-variant bg-surface-container-low p-6 text-center text-body-sm text-on-surface-variant">
                  No introduction video uploaded yet.
                </p>
              )
            }
          >
            {user.videoUrl && (
              <InlineConfirmButton
                label="Remove video"
                prompt="Remove intro video?"
                confirmLabel="Remove"
                className="btn btn-secondary text-error"
                onConfirm={removeVideo}
              />
            )}
          </UploadForm>
        )}
      </div>
    </Container>
  );
}
