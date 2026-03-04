# Deployment Guide: StudyTracker

Since this project utilizes **Vite**, **React**, and **Supabase**, the easiest and most robust option for free hosting is **Vercel** or **GitHub Pages**. 

We recommend **Vercel** because it natively understands Vite routing and automatically handles environment variables globally.

---

## Option 1: Vercel (Recommended - 5 Minutes)

1. Create a GitHub repository for your project and push this code to it:
   \`\`\`bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
   git push -u origin main
   \`\`\`
   *(Make sure your `.env` file is in your `.gitignore` so your keys aren't public!)*

2. Go to [Vercel.com](https://vercel.com/) and sign up with your GitHub account.
3. Click **Add New** -> **Project**.
4. Import the repository you just created.
5. In the **Configure Project** step:
   - Framework Preset: Should automatically detect `Vite`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - **Environment Variables**: Open this section and add the two variables exactly as they appear in your local `.env` file:
     - Name: `VITE_SUPABASE_URL` | Value: `https://...`
     - Name: `VITE_SUPABASE_ANON_KEY` | Value: `ey...`
6. Click **Deploy**. Vercel will build the app and give you a live HTTPS URL. 

---

## Option 2: GitHub Pages

If you prefer GitHub Pages:

1. Push your code to a GitHub repository (Same as Step 1 above).
2. Install the `gh-pages` package:
   \`\`\`bash
   npm install gh-pages --save-dev
   \`\`\`
3. Update `vite.config.js` to include your base path (your repo name):
   \`\`\`javascript
   import { defineConfig } from 'vite'
   import react from '@vitejs/plugin-react'

   export default defineConfig({
     plugins: [react()],
     base: '/YOUR_REPO_NAME/', // Add this line
   })
   \`\`\`
4. Add deployment scripts to `package.json`:
   \`\`\`json
   "scripts": {
     // ... other scripts
     "predeploy": "npm run build",
     "deploy": "gh-pages -d dist"
   }
   \`\`\`
5. **CRITICAL**: Because GitHub Pages is strictly static, environment variables must be injected *during* the build step locally before you deploy, or stored in GitHub Repository Secrets and built via GitHub Actions. If building locally to push:
   \`\`\`bash
   npm run deploy
   \`\`\`
   Ensure your local `.env` is present when you run this command.

6. Go to your GitHub Repo -> Settings -> Pages. Ensure the source is the `gh-pages` branch.
