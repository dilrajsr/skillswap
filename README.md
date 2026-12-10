# SkillSwap

A peer-to-peer skill exchange platform (MERN). Learners request sessions with tutors (or teachers
invite learners), they agree on a date, time and call format, and then both meet in a **study room with
live chat, shared notes and a 1-on-1 video or audio call**. Both earn coins when the session ends.

## Tech stack

| Part      | Technology |
| --------- | ---------- |
| Frontend  | React 19 + Vite, React Router, Context API, Axios, Tailwind CSS 4 |
| Backend   | Node.js + Express 5, Socket.io (live chat, notifications, call signalling) |
| Video     | WebRTC (peer-to-peer, browser to browser) |
| Database  | MongoDB (local or Atlas) with Mongoose |
| Auth      | JWT (Bearer header, stored in localStorage) + bcrypt password hashing |
| Uploads   | Multer (profile pictures, intro videos) with file-signature checks |

## Requirements

- Node.js 20.19+
- MongoDB on `localhost:27017` (or a MongoDB Atlas URL in `.env`)

## Getting started

```bash
npm run setup          # installs the server and the client packages
cp .env.example .env   # optional - change secrets / Mongo URL here
npm run dev:all        # API on :3000 (nodemon) + React on :5173 (Vite)
```

Open **http://localhost:5173**.

Other scripts:

| Script           | What it does |
| ---------------- | ------------ |
| `npm run dev`    | API only, restarts on changes (nodemon) |
| `npm run client` | React dev server only |
| `npm run build`  | Builds the React app into `client/dist` |
| `npm start`      | Production: Express serves the API **and** the built React app on :3000 |

> Video calls need a secure page: `http://localhost` works, but another device on your
> network needs **https** (browsers block the camera on plain http).

## Roles and privileges

All privileges are defined once in [`shared/rules.json`](shared/rules.json). The server enforces them
(`requirePermission` in [`middleware/auth.js`](middleware/auth.js) and in the socket server), and the React
app reads the same file to decide which pages and buttons to show.

| Privilege | Learner | Teacher | Admin |
| --------- | :-----: | :-----: | :---: |
| Edit own profile / picture | ✅ | ✅ | |
| Upload intro video | | ✅ | |
| Learning goals / teaching skills | ✅ | ✅ | |
| Browse learners (Find Students) | | ✅ | ✅ |
| Send a session request (learner → tutor, teacher → learner) | ✅ | ✅ | |
| Withdraw your own request | ✅ | ✅ | |
| Accept / reject / propose a new date for a request sent to you | ✅ | ✅ | |
| Live chat and shared notes in own active session | ✅ | ✅ | |
| Start or answer a video / audio call, screen share | ✅ | ✅ | |
| End session (both get coins) | ✅ | ✅ | |
| Read any chat, remove messages (moderation) | | | ✅ |
| Suspend / restore / delete users | | | ✅ |
| Delete sessions, platform stats, CSV export, activity log | | | ✅ |

A suspended user is logged out everywhere immediately (socket) and cannot log in until restored.
Participants see a notice while an admin is viewing their chat.

## Admin login

- Email: `admin@skillswap.com`
- Password: `admin123`

The admin account is defined in [`config/admin.js`](config/admin.js) (override with `ADMIN_EMAIL` /
`ADMIN_PASSWORD`) and is not stored in the database.

> These defaults are public. Set your own `ADMIN_PASSWORD` and `JWT_SECRET` in `.env` before the app
> is reachable by anyone else.

## Configuration (`.env`)

| Variable         | Default |
| ---------------- | ------- |
| `PORT`           | `3000` |
| `MONGO_URL`      | `mongodb://127.0.0.1:27017/skillswap` |
| `JWT_SECRET`     | built-in development secret - **set your own** |
| `JWT_EXPIRES_IN` | `2h` |
| `CLIENT_URL`     | `http://localhost:5173` (CORS) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin@skillswap.com` / `admin123` |

Client (`client/.env`, optional): `VITE_API_URL` when the API is on another address, and
`VITE_TURN_URL` / `VITE_TURN_USERNAME` / `VITE_TURN_CREDENTIAL` to add a TURN server for video calls
across strict networks (public STUN servers are used by default).

## Project structure

```
server.js              http server + Express app + Socket.io
config/                env settings, MongoDB connection, admin account, permissions
models/                Mongoose schemas: User, Connection (session), Message
routes/                auth, users, connections (+ nested messages), admin
middleware/            auth (JWT, roles, permissions), validate, upload, errorHandler
services/messages.js   chat messages (shared by REST and socket)
socket/                Socket.io: chat, typing, presence, WebRTC signalling
utils/                 EventEmitter bus, activity logger (streams), AppError, files
shared/rules.json      privileges and coin amounts (used by server AND client)
docs/                  Postman collection
client/                React app (Vite)
  src/api/             axios instance (JWT header, 401 handling)
  src/context/         AuthContext, SocketContext, ToastContext
  src/hooks/           useFetch, useChat, useVideoCall (WebRTC)
  src/components/      layout, routing guards, session (ChatPanel, VideoCall, StudyNotebook), ui
  src/pages/           one file per page, admin/ for the nested admin panel
  src/utils/           date formatting, session helpers (isMyTurn ...), permissions
```

## How a session works

1. A learner picks a tutor's skill in **Find Tutor** (or a teacher invites a learner from **Find Students**),
   with a date & time, a duration and video or audio -> the other person gets a live notification.
2. In the **Study lobby** (`/live`) the other person accepts, rejects, or proposes a new date & time.
   Whoever made the latest proposal waits; the other one decides.
3. Once it is accepted, both are taken into the study room (`/sessions/:id`).
4. They chat live and write shared notes (both saved in MongoDB). Either one starts a video or audio
   call, the other answers. The video goes directly between the two browsers (WebRTC); the server only
   relays the offer/answer/ICE messages, and only between the two people in that call.
5. Either one ends the session -> teacher +40 coins, learner +10 coins. The chat and notes stay as a transcript.

## API testing

Import [`docs/SkillSwap.postman_collection.json`](docs/SkillSwap.postman_collection.json) into Postman
and run the folders in order (login requests save their tokens automatically).

## Notes

- Accounts made with the first version of SkillSwap (scrypt hashes) still log in; their password is
  upgraded to bcrypt on the first login.
- Uploaded files go in `uploads/` and the activity log in `logs/` - both are git-ignored.
