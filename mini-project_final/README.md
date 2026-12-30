# DevFlow

DevFlow is a browser-based development workspace that combines a Kanban-style task board with a multi-file code editor and in-browser code execution.

The project has two parts:

- **`client/`** — React + Vite frontend with authentication screens, a Kanban board, Monaco editor, file explorer, and code runner.
- **`authentication/`** — Express + MongoDB backend for registration, login, email verification, password reset, JWT access tokens, refresh-token sessions, and logout.

The frontend proxies `/api/*` requests to the Express server during development, so the browser can use the same-origin `/api/auth` URL.

---

## What the application does

### Development task board

- Create development tasks with a title, description, and programming language.
- Move tasks between **To do**, **In progress**, and **Completed**.
- Drag and drop task cards between columns.
- Open a task in a large editor panel.
- Change the task language from the editor toolbar.
- Delete completed tasks.
- Download a task's current code as a file.

### Multi-file coding workspace

- Every task starts with a `main` file.
- Add virtual folders and additional files by path, such as `src/app.js`.
- Switch between files from the task file explorer.
- Edit code with Monaco Editor, the same editor engine used by VS Code.
- Keep task and file changes in browser `localStorage`.

### Code execution

The frontend can execute supported languages without sending code to the backend:

- **JavaScript** — runs in a browser `AsyncFunction`.
- **TypeScript** — transpiled with the TypeScript compiler, then executed as JavaScript.
- **Python** — loaded through Pyodide from a CDN on first run.
- **HTML** — rendered in a sandboxed iframe.
- **CSS** — wrapped in a generated HTML preview and rendered in a sandboxed iframe.

Java, C, and C++ are available as task languages, but browser-side execution is not implemented. The app reports that server-side execution must be added securely for those languages.

> **Important:** JavaScript and TypeScript execution is not sandboxed. Code runs in the browser page context and should only be used with trusted code. A production coding platform should execute untrusted code in isolated server-side workers or containers.

### Authentication

- Register with username, email, and password.
- Receive a verification OTP by email.
- Verify the email before login.
- Login with email and password.
- Use a short-lived JWT access token.
- Store a refresh token in an HTTP-only cookie.
- Refresh access tokens through a database-backed session.
- Revoke the current session or all sessions.
- Request a password-reset OTP by email.
- Reset the password using the OTP.

---

## Technology stack

### Frontend

| Technology | Purpose |
| --- | --- |
| React 19 | UI components and application state |
| Vite | Development server and production build |
| Monaco Editor | Code editing and syntax highlighting |
| TypeScript | TypeScript transpilation in the browser |
| Pyodide | Python runtime loaded in the browser |
| Browser `localStorage` | Persistent Kanban tasks and code |
| Fetch API | Authentication requests to `/api/auth` |

### Backend

| Technology | Purpose |
| --- | --- |
| Node.js + ESM | JavaScript runtime and module system |
| Express 5 | HTTP API server |
| MongoDB + Mongoose | Users, OTPs, and sessions |
| JSON Web Tokens | Access and refresh tokens |
| Nodemailer + Gmail OAuth2 | Sending verification and reset emails |
| cookie-parser | Reading the refresh-token cookie |
| Morgan | Development request logging |
| dotenv | Loading environment variables |

---

## Project structure

```text
mini-project_final/
├── README.md
├── client/
│   ├── src/
│   │   ├── App.jsx          # Authentication UI, Kanban board, editor, runner
│   │   ├── App.css          # Application styles
│   │   ├── index.css        # Global styles
│   │   └── main.jsx         # React entry point
│   ├── public/              # Static public assets
│   ├── index.html
│   ├── package.json
│   └── vite.config.js       # `/api` proxy to localhost:3000
└── authentication/
    ├── server.js            # Connects MongoDB and starts Express
    ├── src/
    │   ├── app.js           # Express middleware and route mounting
    │   ├── config/
    │   │   ├── config.js    # Environment configuration
    │   │   └── database.js  # MongoDB connection
    │   ├── controllers/
    │   │   └── auth.controller.js
    │   ├── models/
    │   │   ├── user.model.js
    │   │   ├── session.model.js
    │   │   └── otp.model.js
    │   ├── routes/
    │   │   └── auth.routes.js
    │   ├── services/
    │   │   └── email.service.js
    │   └── utils/
    │       └── utils.js
    └── package.json
```

---

## Prerequisites

Install the following before running the project:

- Node.js 20 or newer
- npm
- A MongoDB database
  - A local MongoDB instance, or
  - A hosted MongoDB connection string
- A Gmail OAuth2 configuration if you want verification and password-reset emails

The project currently includes `node_modules/` directories in the workspace, but a normal setup should run `npm install` in both project folders.

---

## Installation

Open a terminal in the project root and install the frontend dependencies:

```bash
cd client
npm install
```

Then install the backend dependencies:

```bash
cd ../authentication
npm install
```

---

## Environment configuration

Create `authentication/.env`:

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/devflow
JWT_SECRET=replace-with-a-long-random-secret

# Required for verification/reset emails
GOOGLE_USER=your-email@gmail.com
GOOGLE_CLIENT_ID=your-google-oauth-client-id
GOOGLE_CLIENT_SECRET=your-google-oauth-client-secret
GOOGLE_REFRESH_TOKEN=your-google-oauth-refresh-token

# Optional; production enables secure/strict cookie behavior
NODE_ENV=development
```

### Variable details

- `MONGO_URI` — MongoDB connection string. This variable is required.
- `JWT_SECRET` — Secret used to sign access and refresh JWTs. Use a long random value.
- `GOOGLE_USER` — Gmail address used as the sender.
- `GOOGLE_CLIENT_ID` — Google OAuth2 client ID.
- `GOOGLE_CLIENT_SECRET` — Google OAuth2 client secret.
- `GOOGLE_REFRESH_TOKEN` — Google OAuth2 refresh token for the Gmail account.
- `NODE_ENV` — Set to `production` for secure cookies and strict same-site behavior.

`MONGO_URI` and `JWT_SECRET` are validated when the backend configuration is loaded. Gmail variables are optional for server startup, but email verification and password reset will fail if they are incomplete.

The frontend currently does not require a `.env` file. Vite proxies `/api` to `http://localhost:3000`.

---

## Running the application

Start the backend first.

```bash
cd authentication
npm run dev
```

This runs `nodemon server.js`, connects to MongoDB, and listens on port **3000**.

In another terminal, start the frontend:

```bash
cd client
npm run dev
```

Vite prints the frontend URL, normally:

```text
http://localhost:5173
```

Open that URL in a browser. The frontend's `/api` proxy forwards authentication requests to `http://localhost:3000`.

### Production build

Build the frontend:

```bash
cd client
npm run build
```

The production files are written to `client/dist/`. The current Vite configuration only defines a development proxy; production deployment also needs a web server or reverse proxy to route `/api` to the Express server.

---

## Authentication flow

1. A user registers through `POST /api/auth/register`.
2. The backend creates a user with `verified: false`.
3. A SHA-256 hash of a generated OTP is saved in MongoDB.
4. The OTP is sent to the user's email through Nodemailer.
5. The user submits the OTP through `POST /api/auth/verify-email`.
6. The backend marks the user as verified and deletes the user's OTP documents.
7. The user logs in through `POST /api/auth/login`.
8. The backend creates a database-backed session and returns:
   - A 15-minute access JWT in the response.
   - A 7-day refresh JWT in an HTTP-only cookie.
9. The frontend stores the access token in `localStorage`.
10. The frontend uses the authenticated user returned by login to display the workspace.

The refresh-token cookie is HTTP-only, so JavaScript cannot read it. The access token is currently stored in `localStorage` and is not automatically attached by the frontend's auth requests.

---

## API endpoints

All endpoints are mounted under:

```text
/api/auth
```

| Method | Endpoint | Purpose | Main input |
| --- | --- | --- | --- |
| POST | `/register` | Create an unverified user and send an OTP | `username`, `email`, `password` |
| POST | `/login` | Login and create a session | `email`, `password` |
| POST | `/verify-email` | Verify a user with an OTP | `email`, `otp` |
| POST | `/forgot-password` | Send a password-reset OTP if the account exists | `email` |
| POST | `/reset-password` | Reset a password using an OTP | `email`, `otp`, `password` |
| GET | `/get-me` | Fetch the authenticated user | `Authorization: Bearer <accessToken>` |
| GET | `/refresh-token` | Rotate refresh token and return a new access token | HTTP-only refresh cookie |
| GET | `/logout` | Revoke the current refresh-token session | HTTP-only refresh cookie |
| GET | `/logout-all` | Revoke all sessions for the current user | HTTP-only refresh cookie |

The backend also registers `GET /verify-email`, but the controller reads OTP and email from `req.body`. A browser GET request normally has no JSON body, so the POST route should be used for verification.

---

## Data storage

### MongoDB

The backend stores:

- **Users** — username, email, hashed password, and verification status.
- **Sessions** — user ID, refresh-token hash, IP, user agent, revoked status, timestamps.
- **OTPs** — email, user ID, OTP hash, timestamps.

### Browser localStorage

The frontend stores:

- `kanbanTasksV2` — tasks, task status, language, files, folders, and code.
- `accessToken` — access JWT returned by login.

Tasks and code are local to the current browser. They are not synchronized to MongoDB or another browser/device.

---

## Current behavior and limitations

- The frontend does not automatically restore a logged-in session on page refresh. `user` begins as `null`, and the frontend does not call `/get-me` or `/refresh-token` during startup.
- The access token is stored in `localStorage`, but the frontend does not attach it to `/get-me` requests.
- The frontend's logout request uses a cookie, and the browser sends it through `credentials: 'include'`.
- The frontend currently has no backend persistence for Kanban tasks or code.
- The frontend's authentication state is held only in React state.
- Passwords are hashed with SHA-256 in the current controller. A production system should use a slow, salted password-hashing algorithm such as Argon2id or bcrypt.
- OTPs are hashed with SHA-256, but there is no OTP expiry field or explicit expiry check in the OTP model/controller.
- Email sending requires complete Gmail OAuth2 variables.
- JavaScript/TypeScript execution runs in the browser page context and is not a secure sandbox.
- Python execution downloads Pyodide from a CDN on first use, so it requires internet access.
- Java, C, and C++ tasks can be created and edited, but cannot be executed by the current frontend.
- The backend has no automated test suite; `npm test` currently exits with an error.
- The frontend's `npm run lint` command uses Oxlint.

These limitations are useful to know when extending the project or preparing it for production.

---

## Useful commands

### Backend

```bash
cd authentication
npm run dev       # Start server with nodemon
```

### Frontend

```bash
cd client
npm run dev       # Start Vite development server
npm run build     # Create production build
npm run preview   # Preview the production build
npm run lint      # Run Oxlint
```

---

## Extending the project

Good next steps would include:

- Add a backend task/file model and API so Kanban data survives devices and browsers.
- Restore login on refresh by calling `/refresh-token` and `/get-me`.
- Attach the access token to authenticated API requests.
- Use Argon2id or bcrypt for password hashing.
- Add OTP expiry and resend/rate-limit behavior.
- Add server-side code execution with isolated containers or workers.
- Add tests for authentication, session rotation, password reset, and frontend interactions.
- Add a production reverse proxy for `/api`.
- Add a frontend `.env.example` and backend `.env.example` file.
- Add input validation and request rate limiting.

---

## License

The backend `package.json` declares the ISC license. No root license file is currently present, so add a `LICENSE` file if the project will be distributed publicly.
