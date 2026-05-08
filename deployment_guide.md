# 🚀 Production Deployment Guide: AcademyFlow

This guide provides a step-by-step roadmap to deploying the Chess Academy CRM to production using the best-in-class platforms for uptime, speed, and security.

---

## 🏗️ Recommended Tech Stack for Production
*   **Database & Auth**: [Supabase](https://supabase.com) (Current choice - reliable and fast).
*   **Backend (Express)**: [Render](https://render.com) or [Railway](https://railway.app) (Optimized for Node.js).
*   **Frontend (React)**: [Vercel](https://vercel.com) (Best-in-class for Vite/React performance).

---

## 🛠️ Step 1: Database Setup (Supabase)

Before deploying the code, your database must be ready.

1.  **Create a New Project**: Go to Supabase and create a fresh production project.
2.  **Apply Schema**: 
    *   Open the **SQL Editor**.
    *   Copy the contents of `schema.sql` and run it.
    *   Copy the contents of `rls_policies.sql` and run it.
3.  **Enable RLS**: Go to **Database > Tables** and ensure every table has "RLS Enabled" (the policies we applied will handle the security).
4.  **Note your Keys**: Go to **Project Settings > API** and copy:
    *   `Project URL`
    *   `anon public` (for Frontend)
    *   `service_role` (for Backend - **KEEP THIS SECRET**)

---

## ⚙️ Step 2: Backend Deployment (Render)

1.  **Create a New Web Service**: Connect your GitHub repository.
2.  **Configuration**:
    *   **Root Directory**: `backend`
    *   **Runtime**: `Node`
    *   **Build Command**: `npm install && npm run build`
    *   **Start Command**: `npm start`
3.  **Environment Variables**: Add the following in the Render dashboard:
    *   `PORT`: `10000`
    *   `SUPABASE_URL`: (Your Supabase URL)
    *   `SUPABASE_SERVICE_ROLE_KEY`: (Your Service Role Key)
    *   `NODE_ENV`: `production`

---

## 🎨 Step 3: Frontend Deployment (Vercel)

1.  **Import Project**: Connect your GitHub repository.
2.  **Configuration**:
    *   **Root Directory**: `frontend`
    *   **Framework Preset**: `Vite`
    *   **Build Command**: `npm run build`
    *   **Output Directory**: `dist`
3.  **Environment Variables**:
    *   `VITE_SUPABASE_URL`: (Your Supabase URL)
    *   `VITE_SUPABASE_ANON_KEY`: (Your public anon key)
    *   `VITE_API_URL`: (The URL of your deployed Backend on Render, e.g., `https://your-backend.onrender.com/api`)

---

## 🔒 Security & Environment Variables

Environment variables (`.env` files) contain sensitive keys (like Supabase Service Role keys). **Never** upload these to GitHub.

### How to Hide `.env` Files
1.  **Check `.gitignore`**: Ensure your `.gitignore` file contains `.env`, `.env.local`, etc.
2.  **Verify Status**: Run `git status` to make sure your `.env` files are not being tracked.
3.  **Untrack if needed**: If you accidentally added an `.env` file, remove it from the cache:
    ```bash
    git rm --cached .env
    ```

### Managing Secrets in Production
Instead of files, you add these values directly to your deployment platform:
*   **Vercel**: Project Settings > Environment Variables.
*   **Render**: Dashboard > Your Service > Environment.

---

## 📁 Repository Management: What to Upload

### ✅ DO Upload (Source Code & Config)
These files are required for the app to build and run:
*   **Source Folders**: `frontend/src`, `backend/src`, `public`.
*   **Package Manifests**: `package.json`, `package-lock.json` (essential for dependency versions).
*   **Configs**: `tsconfig.json`, `vite.config.ts`, `tailwind.config.js`.
*   **Database**: `migrations/`, `schema.sql` (for tracking database changes).
*   **Documentation**: `README.md`, `AGENTS.md`, `deployment_guide.md`.

### ❌ DO NOT Upload (Secrets & Junk)
These files should be excluded via `.gitignore`:
*   **Secrets**: `.env`, `.env.*`, `*.pem`, `*.key`.
*   **Dependencies**: `node_modules/` (installed on the server).
*   **Build Artifacts**: `dist/`, `build/`, `out/`.
*   **Local Metadata**: `.agents/`, `.vscode/`, `.idea/`, `.DS_Store`.
*   **Logs**: `*.log`, `npm-debug.log*`.


---

## ⚡ Performance & Stability Tips

1.  **Custom Domains**: Use a custom domain (e.g., `crm.youracademy.com`) for a professional feel and better SEO.
2.  **Health Checks**: Set up Render's health check path to `/api/health` (if implemented) to ensure the service restarts if it crashes.
3.  **Log Monitoring**: Use the "Logs" tab on Vercel and Render to catch errors in real-time.
4.  **CORS**: Ensure your Backend allows requests from your Frontend's production URL.

---

## 🆘 Troubleshooting
*   **"CORS Error"**: Update your backend `cors` configuration to include your Vercel URL.
*   **"Module Not Found"**: Check if you added the dependency to `package.json` and not just installed it locally.
*   **"500 Internal Server Error"**: Usually means an environment variable is missing in the backend dashboard.
