# HomeHub-web

**HomeHub-web** is the desktop and responsive web client companion to the HomeHub family management platform, built with React, Vite, React Router, Tailwind CSS, and Firebase. It provides a centralized household command center for authentication, chore delegation, budgeting, shared schedules and meal planning, health tracking, and real-time location check-ins.


## Key Features & Modules

* **Authentication & Household Gateway (`src/pages/Login.jsx`, `src/pages/JoinFamily.jsx`, `src/pages/Profile.jsx`)**
* Email/password authentication, account registration, and session management via React Context
* Multi-tenant household isolation scoped by `FamilyID`, including invite-code join requests and admin approval workflows
* Role-Based Access Control (RBAC) separating **Admin** privileges from **Member** views, profile avatar uploads via Firebase Storage, and manual JSON database backups


* **Task & Chore Delegation (`src/pages/Chores.jsx`)**
* Chore assignment and status tracking across *Pending*, *In Progress*, and *Completed* states
* Gamified reward points and point redemption options (such as allowance conversion or chore passes)


* **Household Budget & Finances (`src/pages/Budget.jsx`)**
* Shared household expense tracking, monthly budget/salary controls, and category spending limits for Admins
* Member-specific allowance and reward views


* **Shared Calendar & Meal Logistics (`src/pages/Calendar.jsx`)**
* Household event scheduling and weekly meal planning paired with grocery ingredient checklists


* **Location Check-Ins & Health Management (`src/pages/Location.jsx`, `src/pages/Health.jsx`)**
* Real-time geolocation updates and household member presence views
* Shared health records for medications, appointments, and emergency details


## Project Structure

```text
HomeHub-web/
├── public/
├── src/
│   ├── assets/
│   ├── components/         # Shared UI elements (MainLayout, NetworkBanner, Navbar, Sidebar, Modal)
│   ├── context/            # AuthContext.jsx, FamilyContext.jsx
│   ├── firebase/           # firebaseConfig.js (Auth, Firestore, Storage)
│   ├── hooks/              # Custom hooks (useAuth, useChores)
│   ├── pages/              # Feature modules
│   │   ├── Dashboard.jsx
│   │   ├── Login.jsx
│   │   ├── JoinFamily.jsx
│   │   ├── Profile.jsx
│   │   ├── Chores.jsx
│   │   ├── Budget.jsx
│   │   ├── Calendar.jsx
│   │   ├── Health.jsx
│   │   └── Location.jsx
│   ├── services/           # Firestore service helpers
│   ├── utils/              # storageService.js and formatting helpers
│   ├── App.jsx             # Central routing configuration
│   ├── index.css           # Tailwind CSS and global styles
│   └── main.jsx            # Application entry point
├── .env.example            # Environment variable template
├── .gitignore
├── firebase.json           # Firebase Hosting configuration
├── package.json
└── vite.config.js

```


## Getting Started

### 1. Clone and Install Dependencies

```bash
git clone https://github.com/luvuyo-tshabalala/HomeHub-web.git
cd HomeHub-web
npm install

```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and populate your Firebase web configuration values:

```bash
# macOS / Linux / Git Bash
cp .env.example .env

# Windows Command Prompt
copy .env.example .env

```

```ini
VITE_FIREBASE_API_KEY=your_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_web_app_id

```

### 3. Run the Development Server

```bash
npm run dev

```

Open `http://localhost:5173` in your browser to view the application.

---

## Team Collaboration & Branching

To minimize merge conflicts, team members work on dedicated feature branches and scoped modules:

| **Luvuyo** | `feature/web-auth-luvuyo` | `src/pages/Login.jsx` | Authentication, registration, and role state

 |
| **Lesedi** | `feature/web-chores-lesedi` | `src/pages/Chores.jsx` | Chores, task statuses, and reward points

 |
| **Khwezi** | `feature/web-budget-khwezi` | `src/pages/Budget.jsx` | Household budget, expenses, and limits

 |
| **Thabang** | `feature/web-calendar-thabang` | `src/pages/Calendar.jsx` | Shared calendar, meal plans, and grocery lists

 |
| **Lee** | `feature/web-location-lee` | `src/pages/Location.jsx` | Geolocation check-ins, household presence, and health info




## Deployment (Firebase Hosting)

1. Build the production bundle into `dist/`:
```bash
npm run build

```


2. Install and authenticate the Firebase CLI, then initialize hosting with `dist` as the public directory and SPA rewrites enabled (`**` $\rightarrow$ `/index.html`):


```bash
npm install -g firebase-tools
firebase login
firebase init hosting

```


3. Deploy the web app:


```bash
firebase deploy --only hosting

```

## Live Website
* Link: https://homehub-88bb9.web.app
