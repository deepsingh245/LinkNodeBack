# LinkNodeBack - LinkedIn AI Publishing Platform

A powerful Node.js backend for managing, scheduling, and analyzing LinkedIn content. Powered by AI for content generation and BullMQ for robust background job scheduling.

## 🏗️ System Architecture

The system is built on a scalable Node.js architecture using the following core components:

*   **API Layer**: Express.js with TypeScript.
*   **Database**: PostgreSQL, accessed using Prisma ORM.
*   **Authentication**: Auth for user management + LinkedIn OAuth 2.0 for social connection.
*   **Job Queue**: BullMQ (Redis-backed) for reliable post scheduling and publishing.
*   **AI Engine**: Google Gemini for generating content in various styles.

### Workflows

#### 🔐 Authentication & LinkedIn Connection
```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant Backend
    participant LinkedIn

    User->>Frontend: Clicks "Connect LinkedIn"
    Frontend->>Backend: GET /api/auth/linkedin/url
    Backend-->>Frontend: Returns OAuth URL
    Frontend->>User: Redirects to LinkedIn
    User->>LinkedIn: Approves Permissions
    LinkedIn-->>Frontend: Redirects with Authorization Code
    Frontend->>Backend: POST /api/auth/linkedin/connect { code }
    Backend->>LinkedIn: Exchange Code for Access Token
    LinkedIn-->>Backend: Access Token & Refresh Token
    Backend->>Backend: Upsert LinkedinAccount (DB)
    Backend-->>Frontend: Success (Account Linked)
```

#### 📅 Post Scheduling & Publishing
```mermaid
sequenceDiagram
    participant User
    participant Backend
    participant Redis(Queue)
    participant Worker
    participant LinkedIn

    User->>Backend: POST /api/posts/generate (Topic + Style)
    Backend-->>User: Returns AI Content
    User->>Backend: POST /api/posts/:id/schedule (Date)
    Backend->>Redis: Add Job 'publish-post' (Delay: X ms)
    Backend-->>User: Post Status: SCHEDULED
    
    Note over Redis, Worker: Time passes...
    
    Redis->>Worker: Job Ready -> Process
    Worker->>Backend: Fetch Post & Token
    Worker->>LinkedIn: POST /ugcPosts (Publish)
    LinkedIn-->>Worker: Success (Post URN)
    Worker->>Backend: Update Post Status: PUBLISHED
```

---

## 🚀 Getting Started

### Prerequisites
*   Node.js v18+
*   Redis (Local or Cloud)
*   PostgreSQL database (any provider, e.g., Supabase, Render, Railway)
*   LinkedIn Developer App

### Installation

1.  **Clone & Install**
    ```bash
    git clone <repo-url>
    cd LinkNodeBack
    npm install
    ```

2.  **Environment Configuration**
    Create a `.env` file in the root directory:

    ```env
    # Server
    PORT=3000

    # PostgreSQL Database
    DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE"
    # Optional direct URL for Prisma migrations (if needed)
    DIRECT_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE"

    # Background Jobs
    REDIS_URL="redis://localhost:6379"

    # AI
    API_KEY="sk-..."

    # LinkedIn App
    LINKEDIN_CLIENT_ID="[client-id]"
    LINKEDIN_CLIENT_SECRET="[client-secret]"
    ```

3.  **Database Setup**
    Sync the Prisma schema with your database:
    ```bash
    npx prisma generate
    npx prisma db push
    ```

4.  **Running the Server**
    ```bash
    # Development Mode (Hot Reload)
    npm run dev

    # Production Mode
    npm start
    ```

---

## 📚 API Reference

### Auth & Accounts

#### `GET /api/auth/linkedin/url`
Returns the LinkedIn OAuth authorization URL.
**Response**: `{ "url": "https://www.linkedin.com/oauth/v2/authorization?..." }`

#### `POST /api/auth/linkedin/connect`
Finalizes the LinkedIn connection.
**Headers**: `Authorization: Bearer <SUPABASE_JWT>`
**Body**:
```json
{
  "code": "AQC..." // Code received from LinkedIn redirect
}
```

### Content & Posts

#### `POST /api/posts/generate`
Generate post content using AI.
## **Body**:
```json
{
  "topic": "Future of AI",
  "style": "VIRAL", // Options: PROFESSIONAL, CASUAL, VIRAL
  "context": "Focus on ethical implications"
}
```

#### `POST /api/posts`
Create a new draft post.
**Headers**: `Authorization: Bearer <SUPABASE_JWT>`
**Body**:
```json
{
  "content": "My amazing LinkedIn post content...",
  "mediaUrls": []
}
```

#### `POST /api/posts/:id/schedule`
Schedule a draft for publication.
**Headers**: `Authorization: Bearer <SUPABASE_JWT>`
**Body**:
```json
{
  "scheduledAt": "2024-12-25T10:00:00.000Z",
  "linkedinAccountId": "uuid-..."
}
```

#### `POST /api/posts/:id/publish`
Publish a post immediately.
**Headers**: `Authorization: Bearer <SUPABASE_JWT>`
**Body**:
```json
{
  "linkedinAccountId": "uuid-..."
}
```

### Analytics

#### `GET /api/analytics/dashboard`
Get aggregated metrics for the authenticated user.
**Headers**: `Authorization: Bearer <SUPABASE_JWT>`
**Response**:
```json
{
  "overview": {
    "totalPosts": 15,
    "totalLikes": 1250,
    "totalViews": 50000,
    "totalShares": 45
  },
  "recentPosts": [...]
}
```

---

## 🛠️ Tech Stack Details

*   **Prisma v7** with **@prisma/adapter-pg**: Enables PostgreSQL connection via a Prisma adapter. Connection strings are read from `.env` using `dotenv`.
*   **BullMQ**: Uses Redis to handle job persistence. If the server restarts, scheduled posts remain in the queue and will be processed when the server comes back up.
*   **Safe-Guards**: The API implements global error handling and strictly validates environment variables on startup.
