# SOUL UNFILTERED – Live Fan Community Chat

A modern, dark esports-inspired real-time community chat platform built for SOUL fans. Visitors enter a display name, click **Join Community**, and immediately participate in the single live group chat with real-time presence, photo/short-video sharing, emoji reactions, replies, and session-scoped message deletion.

## Folder Structure

```text
D:\project\unfiltered
├── backend
│   ├── src
│   │   ├── config
│   │   │   ├── cloudinary.js       # Cloudinary SDK configuration
│   │   │   ├── db.js               # MongoDB connection
│   │   │   └── env.js              # Environment config & limits
│   │   ├── middleware
│   │   │   ├── rateLimiters.js     # Express rate limiters (API, messages, uploads)
│   │   │   └── upload.js           # Multer memory upload + MIME/magic-byte/MP4 duration validation
│   │   ├── models
│   │   │   └── Message.js          # Persistent message schema (text, media, replyTo, likes, reactions)
│   │   ├── routes
│   │   │   ├── media.js            # POST /api/media/upload
│   │   │   └── messages.js         # GET/POST/DELETE messages, likes, reactions
│   │   ├── services
│   │   │   ├── mediaService.js     # Cloudinary upload/delete (plus optional local driver for offline dev)
│   │   │   ├── presenceManager.js  # Deduplicated session presence & stale heartbeat sweep
│   │   │   └── spamGuard.js        # Per-session burst & duplicate message protection
│   │   ├── socket
│   │   │   └── index.js            # Socket.IO chat, presence, typing indicators, heartbeats
│   │   ├── utils
│   │   │   └── validators.js       # Display name anti-impersonation, magic bytes, MP4 mvhd duration parser
│   │   ├── app.js                  # Express app & REST endpoints
│   │   └── server.js               # HTTP + Socket.IO server entrypoint
│   ├── tests
│   │   ├── presence.test.js        # Presence deduplication & heartbeat expiry tests
│   │   └── validators.test.js      # Name validation, magic bytes, MP4 duration & spam tests
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
├── frontend
│   ├── src
│   │   ├── components
│   │   │   ├── BrandMark.jsx       # SOUL UNFILTERED emblem
│   │   │   ├── ChatLayout.jsx      # Desktop 3-column & mobile full-screen chat layout
│   │   │   ├── MediaLightbox.jsx   # Full-screen image preview modal
│   │   │   ├── MessageComposer.jsx # Input, emoji picker, media preview & upload progress bar
│   │   │   ├── MessageItem.jsx     # Message bubble, inline video/image, likes, reactions, reply, delete
│   │   │   ├── OnlineUsersPanel.jsx# Live online count & searchable member list
│   │   │   └── WelcomeScreen.jsx   # Entry screen ("Welcome to the SOUL Family")
│   │   ├── context
│   │   │   ├── SessionContext.jsx  # Anonymous visitorId + displayName in sessionStorage
│   │   │   └── SocketContext.jsx   # Socket.IO connection, reconnect, presence & 15s heartbeat
│   │   ├── services
│   │   │   └── api.js              # Axios REST client + XHR upload progress
│   │   ├── utils
│   │   │   ├── constants.js        # Limits, emojis, API/Socket URLs
│   │   │   └── format.js           # Timestamps, initials, MP4 client duration reader
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── Dockerfile
│   ├── index.html
│   ├── nginx.conf
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── package.json
├── .gitignore
├── docker-compose.yml
└── README.md
```

## Installation & Local Setup

### 1. Backend
```powershell
cd D:\project\unfiltered\backend
copy .env.example .env
# Edit .env with your MONGODB_URI and Cloudinary credentials
# (For quick offline testing without Cloudinary, set STORAGE_DRIVER=local)
npm install
npm run dev
```

### 2. Frontend
```powershell
cd D:\project\unfiltered\frontend
copy .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

### 3. Run Backend Tests
```powershell
cd D:\project\unfiltered\backend
npm test
```

## Production Deployment (Docker Compose)
1. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in your shell or `.env` at the project root.
2. Run:
```bash
docker compose up --build -d
```
The app will be served at `http://localhost:8080` (Nginx proxies `/api/` and `/socket.io/` to the backend).

