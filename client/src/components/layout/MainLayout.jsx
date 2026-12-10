import { Link, Outlet, useLocation } from "react-router-dom";
import { useSocket } from "../../context/SocketContext";
import { MicIcon, VideoIcon } from "../Icons";
import Footer from "./Footer";
import Navbar from "./Navbar";

// a call is ringing while the user is on another page
function IncomingCallBanner() {
  const { incomingCall } = useSocket();
  const location = useLocation();
  if (!incomingCall) return null;

  const roomPath = `/sessions/${incomingCall.connectionId}`;
  if (location.pathname === roomPath) return null; // the room shows its own Accept button

  const isAudio = incomingCall.mode === "audio";

  return (
    <div className="sticky top-[57px] z-30 animate-fade-in border-b border-brand-200 bg-primary-container" role="alert">
      <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-page-margin">
        <p className="flex items-center gap-2 text-label-lg text-on-primary-container">
          <span className="animate-pulse">{isAudio ? <MicIcon size={16} /> : <VideoIcon size={16} />}</span>
          <span>
            {incomingCall.from.name} is starting an {isAudio ? "audio" : "video"} call ({incomingCall.skill})
          </span>
        </p>
        <Link to={roomPath} className="btn btn-primary btn-sm">
          Join call
        </Link>
      </div>
    </div>
  );
}

// the frame around every page: nav on top, page in the middle (Outlet), footer at the bottom
export default function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <Navbar />
      <IncomingCallBanner />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
