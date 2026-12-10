import { useEffect, useRef, useState } from "react";
import useVideoCall from "../../hooks/useVideoCall";
import { MicIcon, PhoneOffIcon, ScreenShareIcon, VideoIcon } from "../Icons";
import { Avatar } from "../ui";

// <video> that shows a MediaStream (srcObject can't be set with a JSX attribute)
function StreamVideo({ stream, muted, mirrored, className }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream || null;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={`${className} ${mirrored ? "-scale-x-100" : ""}`} />;
}

function CallTimer() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 font-mono text-xs text-white tabular-nums">
      <span className="size-1.5 rounded-full bg-red-400" aria-hidden="true" />
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}

function ControlButton({ onClick, active = true, danger, label, children }) {
  const style = danger
    ? "bg-red-600 hover:bg-red-700 text-white"
    : active
      ? "bg-white/15 hover:bg-white/25 text-white"
      : "bg-white text-stage hover:bg-white/85";
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={!danger ? active : undefined}
      className={`flex size-11 items-center justify-center rounded-full transition ${style}`}
    >
      {children}
    </button>
  );
}

// 1-on-1 video OR audio call inside an active study room.
// Both teachers and learners can start or answer either mode.
export default function VideoCall({ connection, other }) {
  const call = useVideoCall(connection.id);
  const secure = window.isSecureContext;
  const preferredAudio = connection.callMode === "audio";

  const inCall = call.status === "connecting" || call.status === "in-call";
  const busy = call.status !== "idle";
  const isAudioCall = busy ? call.callMode === "audio" : call.ringing?.mode === "audio";
  const hasCameraVideo = call.localStream?.getVideoTracks().length > 0;
  const remoteHasVideo = call.remoteStream?.getVideoTracks().length > 0;

  return (
    <section className="flex flex-col overflow-hidden rounded-md border border-stage-raised bg-stage" aria-label="Study call">
      <div className="relative aspect-video w-full bg-stage-deep">
        {/* always mounted during a call so remote audio plays even in audio-only mode */}
        {inCall && call.remoteStream && (
          <StreamVideo stream={call.remoteStream} className={`absolute inset-0 size-full object-cover ${remoteHasVideo && !isAudioCall ? "" : "invisible"}`} />
        )}

        {(!inCall || !remoteHasVideo || isAudioCall) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
            <div className={`rounded-full ${call.status === "in-call" && isAudioCall ? "ring-4 ring-primary/60" : ""}`}>
              <Avatar person={{ name: other.name, pictureUrl: other.pictureUrl }} size={84} className="ring-white/20" />
            </div>

            {call.status === "idle" && !call.ringing && (
              <>
                <p className="font-display text-headline-sm">Study room with {other.name}</p>
                <p className="max-w-sm text-sm text-ink-400">
                  Agreed format: <strong className="text-white">{preferredAudio ? "Audio call" : "Video call"}</strong>. Start either a video or audio call when you&rsquo;re both ready.
                </p>
              </>
            )}

            {call.status === "idle" && call.ringing && (
              <>
                <p className="animate-pulse font-display text-headline-sm">
                  {call.ringing.from.name} is starting {call.ringing.mode === "audio" ? "an audio call" : "a video call"}...
                </p>
                <div className="flex gap-3">
                  <button type="button" onClick={call.acceptCall} className="btn bg-green-600 text-white hover:bg-green-700">
                    Accept {call.ringing.mode === "audio" ? "audio" : "video"}
                  </button>
                  <button type="button" onClick={call.declineCall} className="btn btn-danger">
                    Decline
                  </button>
                </div>
              </>
            )}

            {call.status === "calling" && (
              <p className="animate-pulse font-display text-headline-sm">
                Calling {other.name} ({isAudioCall ? "Audio" : "Video"})...
              </p>
            )}
            {call.status === "connecting" && <p className="animate-pulse font-display text-headline-sm">Connecting...</p>}
            {call.status === "in-call" && isAudioCall && (
              <p className="text-sm text-ink-300">Audio call active with {other.name}</p>
            )}
            {call.status === "in-call" && !isAudioCall && !remoteHasVideo && (
              <p className="text-sm text-ink-400">{other.name} joined with audio only — camera is off.</p>
            )}
          </div>
        )}

        {/* me, small in the corner (video calls only) */}
        {busy && !isAudioCall && (call.screenStream || hasCameraVideo) && (
          <div className="absolute right-3 bottom-3 w-1/4 min-w-24 overflow-hidden rounded-sm border-2 border-white/30 bg-black">
            <StreamVideo stream={call.screenStream || call.localStream} muted mirrored={!call.screenStream} className="aspect-video w-full object-cover" />
            {!call.camOn && !call.screenStream && (
              <div className="absolute inset-0 flex items-center justify-center bg-stage-raised font-mono text-label-md text-white/80">Camera off</div>
            )}
          </div>
        )}

        {call.status === "in-call" && (
          <div className="absolute top-3 left-3 flex gap-2">
            <CallTimer />
            <span className="rounded-full bg-black/60 px-2.5 py-1 font-mono text-label-sm tracking-wider text-white uppercase">
              {isAudioCall ? "Audio" : "Video"}
            </span>
            {call.screenStream && (
              <span className="rounded-full bg-secondary px-2.5 py-1 font-mono text-label-sm tracking-wider text-on-secondary uppercase">Sharing screen</span>
            )}
          </div>
        )}
      </div>

      <div className="flex min-h-[72px] flex-wrap items-center justify-center gap-3 px-4 py-3">
        {call.status === "idle" && !call.ringing && (
          <>
            <button
              type="button"
              onClick={() => call.startCall("video")}
              disabled={!secure}
              className={`btn ${preferredAudio ? "bg-white/15 text-white hover:bg-white/25" : "btn-primary"}`}
            >
              <VideoIcon size={16} />
              <span>Start video call</span>
            </button>
            <button
              type="button"
              onClick={() => call.startCall("audio")}
              disabled={!secure}
              className={`btn ${preferredAudio ? "btn-primary" : "bg-white/15 text-white hover:bg-white/25"}`}
            >
              <MicIcon size={16} />
              <span>Start audio call</span>
            </button>
          </>
        )}
        {call.status === "calling" && (
          <button type="button" onClick={call.hangUp} className="btn btn-danger">
            Cancel call
          </button>
        )}
        {inCall && (
          <>
            <ControlButton onClick={call.toggleMic} active={call.micOn} label={call.micOn ? "Mute microphone" : "Unmute microphone"}>
              <MicIcon size={18} muted={!call.micOn} />
            </ControlButton>
            {!isAudioCall && (
              <>
                <ControlButton onClick={call.toggleCamera} active={call.camOn} label={call.camOn ? "Turn camera off" : "Turn camera on"}>
                  <VideoIcon size={18} />
                </ControlButton>
                <ControlButton onClick={call.toggleScreenShare} active={!call.screenStream} label={call.screenStream ? "Stop sharing screen" : "Share screen"}>
                  <ScreenShareIcon size={18} />
                </ControlButton>
              </>
            )}
            <ControlButton onClick={call.hangUp} danger label="Hang up">
              <PhoneOffIcon size={18} />
            </ControlButton>
          </>
        )}
      </div>

      {(call.notice || !secure) && (
        <p className="border-t border-white/10 px-4 py-2.5 text-center text-xs font-medium text-amber-300" role="status">
          {secure ? call.notice : "Calls need a secure page: open the app on http://localhost or over https."}
        </p>
      )}
    </section>
  );
}
