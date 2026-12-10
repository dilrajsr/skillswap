import { useCallback, useEffect, useRef, useState } from "react";
import { useSocket } from "../context/SocketContext";

// Public STUN servers let the two browsers find a route to each other.
// For calls between very strict networks add a TURN server in client/.env.
const ICE_SERVERS = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
if (import.meta.env.VITE_TURN_URL) {
  ICE_SERVERS.push({
    urls: import.meta.env.VITE_TURN_URL,
    username: import.meta.env.VITE_TURN_USERNAME,
    credential: import.meta.env.VITE_TURN_CREDENTIAL,
  });
}

const END_REASONS = {
  declined: "The call was declined.",
  "no-answer": "No answer - the call was not picked up.",
  "hung-up": "The call has ended.",
  disconnected: "The other person left the call.",
  "session-ended": "The session ended, so the call was closed.",
};

const BLOCKED = "Camera / microphone permission was blocked. Allow it from the browser's address bar and try again.";

// Requests microphone (for audio mode) or camera + microphone (for video mode).
async function getMedia(mode = "video") {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("This browser can't use media here. Open the app on http://localhost or over https.");
  }

  if (mode === "audio") {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      return { stream, warning: "" };
    } catch (err) {
      if (err.name === "NotAllowedError") throw new Error(BLOCKED);
      return { stream: new MediaStream(), warning: "Microphone is busy or missing, so you joined to listen only." };
    }
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true });
    return { stream, warning: "" };
  } catch (err) {
    if (err.name === "NotAllowedError") throw new Error(BLOCKED);
    console.warn("Camera not available:", err.name);
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    return { stream, warning: "Your camera is busy or missing, so you joined with audio only." };
  } catch (err) {
    if (err.name === "NotAllowedError") throw new Error(BLOCKED);
    console.warn("Microphone not available:", err.name);
  }

  return { stream: new MediaStream(), warning: "Your camera and microphone are busy or missing, so you joined to watch and listen only." };
}

// WebRTC 1-on-1 video & audio call for one session.
export default function useVideoCall(connectionId) {
  const { socket, incomingCall, setIncomingCall } = useSocket();
  const [status, setStatus] = useState("idle"); // idle | calling | connecting | in-call
  const [callMode, setCallMode] = useState("video"); // video | audio
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [screenStream, setScreenStream] = useState(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [notice, setNotice] = useState("");

  const statusRef = useRef("idle");
  const modeRef = useRef("video");
  const pcRef = useRef(null);
  const localRef = useRef(null);
  const screenTrackRef = useRef(null);
  const pendingIce = useRef([]);

  const ringing = incomingCall?.connectionId === connectionId ? incomingCall : null;

  const changeStatus = (next) => {
    statusRef.current = next;
    setStatus(next);
  };

  const cleanup = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
    localRef.current?.getTracks().forEach((t) => t.stop());
    localRef.current = null;
    screenTrackRef.current?.stop();
    screenTrackRef.current = null;
    pendingIce.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setScreenStream(null);
    setMicOn(true);
    setCamOn(true);
    changeStatus("idle");
  }, []);

  const hangUp = useCallback(() => {
    socket?.emit("call:end", { connectionId });
    cleanup();
  }, [socket, connectionId, cleanup]);

  const sendSignal = useCallback((data) => socket?.emit("call:signal", { connectionId, data }), [socket, connectionId]);

  const createPeer = useCallback(
    (isCaller, mode = "video") => {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const local = localRef.current;
      local.getTracks().forEach((track) => pc.addTrack(track, local));
      if (isCaller) {
        if (local.getAudioTracks().length === 0) pc.addTransceiver("audio", { direction: "recvonly" });
        if (mode === "video" && local.getVideoTracks().length === 0) pc.addTransceiver("video", { direction: "recvonly" });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) sendSignal({ type: "ice", candidate: event.candidate.toJSON() });
      };
      pc.ontrack = (event) => setRemoteStream(event.streams[0]);
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") changeStatus("in-call");
        if (pc.connectionState === "failed") {
          setNotice("Could not connect the call (a firewall may be blocking it).");
          hangUp();
        }
      };

      pcRef.current = pc;
      return pc;
    },
    [sendSignal, hangUp]
  );

  const keepLocalStream = ({ stream, warning }) => {
    localRef.current = stream;
    setLocalStream(stream);
    setCamOn(stream.getVideoTracks().length > 0);
    setMicOn(stream.getAudioTracks().length > 0);
    setNotice(warning);
  };

  // either participant can start a video or audio call
  const startCall = useCallback(
    async (mode = "video") => {
      const targetMode = mode === "audio" ? "audio" : "video";
      setNotice("");
      modeRef.current = targetMode;
      setCallMode(targetMode);
      try {
        keepLocalStream(await getMedia(targetMode));
      } catch (err) {
        setNotice(err.message);
        return;
      }
      changeStatus("calling");
      socket.timeout(8000).emit("call:invite", { connectionId, mode: targetMode }, (err, res) => {
        if (err || !res.ok) {
          setNotice(err ? "The server did not answer. Please try again." : res.message);
          cleanup();
        }
      });
    },
    [socket, connectionId, cleanup]
  );

  const acceptCall = useCallback(async () => {
    const targetMode = ringing?.mode === "audio" ? "audio" : "video";
    setNotice("");
    setIncomingCall(null);
    modeRef.current = targetMode;
    setCallMode(targetMode);
    try {
      keepLocalStream(await getMedia(targetMode));
    } catch (err) {
      setNotice(err.message);
      socket.emit("call:decline", { connectionId });
      return;
    }
    createPeer(false, targetMode);
    changeStatus("connecting");
    socket.emit("call:accept", { connectionId }, (res) => {
      if (!res?.ok) {
        setNotice(res?.message || "Could not join the call.");
        cleanup();
      }
    });
  }, [ringing, socket, connectionId, createPeer, cleanup, setIncomingCall]);

  const declineCall = useCallback(() => {
    socket.emit("call:decline", { connectionId });
    setIncomingCall(null);
  }, [socket, connectionId, setIncomingCall]);

  useEffect(() => {
    if (!socket) return;

    const flushIce = async () => {
      for (const candidate of pendingIce.current) {
        await pcRef.current?.addIceCandidate(candidate).catch(() => {});
      }
      pendingIce.current = [];
    };

    const onAccepted = async ({ connectionId: id, mode }) => {
      if (id !== connectionId || statusRef.current !== "calling") return;
      const targetMode = mode === "audio" ? "audio" : modeRef.current;
      changeStatus("connecting");
      const pc = createPeer(true, targetMode);
      await pc.setLocalDescription(await pc.createOffer());
      sendSignal({ type: "offer", sdp: pc.localDescription.toJSON() });
    };

    const onSignal = async ({ connectionId: id, data }) => {
      const pc = pcRef.current;
      if (id !== connectionId || !pc) return;
      try {
        if (data.type === "offer") {
          await pc.setRemoteDescription(data.sdp);
          await flushIce();
          await pc.setLocalDescription(await pc.createAnswer());
          sendSignal({ type: "answer", sdp: pc.localDescription.toJSON() });
        } else if (data.type === "answer") {
          await pc.setRemoteDescription(data.sdp);
          await flushIce();
        } else if (data.type === "ice") {
          if (pc.remoteDescription) await pc.addIceCandidate(data.candidate);
          else pendingIce.current.push(data.candidate);
        }
      } catch (err) {
        console.error("WebRTC signal failed:", err);
      }
    };

    const onEnded = ({ connectionId: id, reason }) => {
      if (id !== connectionId || statusRef.current === "idle") return;
      setNotice(END_REASONS[reason] || "The call has ended.");
      cleanup();
    };

    socket.on("call:accepted", onAccepted);
    socket.on("call:signal", onSignal);
    socket.on("call:ended", onEnded);
    return () => {
      socket.off("call:accepted", onAccepted);
      socket.off("call:signal", onSignal);
      socket.off("call:ended", onEnded);
    };
  }, [socket, connectionId, createPeer, sendSignal, cleanup]);

  useEffect(() => {
    return () => {
      if (statusRef.current !== "idle") socket?.emit("call:end", { connectionId });
      cleanup();
    };
  }, [socket, connectionId, cleanup]);

  const toggleMic = () => {
    const tracks = localRef.current?.getAudioTracks() || [];
    tracks.forEach((t) => (t.enabled = !t.enabled));
    setMicOn(tracks.some((t) => t.enabled));
  };

  const toggleCamera = () => {
    const tracks = localRef.current?.getVideoTracks() || [];
    tracks.forEach((t) => (t.enabled = !t.enabled));
    setCamOn(tracks.some((t) => t.enabled));
  };

  const stopSharing = useCallback(async () => {
    const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === "video");
    const cameraTrack = localRef.current?.getVideoTracks()[0];
    if (sender && cameraTrack) await sender.replaceTrack(cameraTrack);
    screenTrackRef.current?.stop();
    screenTrackRef.current = null;
    setScreenStream(null);
  }, []);

  const toggleScreenShare = useCallback(async () => {
    if (screenTrackRef.current) return stopSharing();

    const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === "video");
    if (!sender) {
      setNotice("Screen sharing is available in video calls.");
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const track = display.getVideoTracks()[0];
      await sender.replaceTrack(track);
      screenTrackRef.current = track;
      setScreenStream(display);
      track.onended = stopSharing;
    } catch (err) {
      if (err.name !== "NotAllowedError") setNotice("Could not share the screen.");
    }
  }, [stopSharing]);

  return {
    status,
    callMode,
    ringing,
    localStream,
    remoteStream,
    screenStream,
    micOn,
    camOn,
    notice,
    startCall,
    acceptCall,
    declineCall,
    hangUp,
    toggleMic,
    toggleCamera,
    toggleScreenShare,
  };
}
