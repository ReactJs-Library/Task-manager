# Deployment

## Supabase data and authentication

1. Open the Supabase project dashboard and select **SQL Editor**.
2. Run the contents of [`supabase/schema.sql`](supabase/schema.sql). The table uses row level security so signed-in users can only read and change their own tasks.
3. In **Authentication → URL Configuration**, set the Site URL to `https://vishalgandla.online/task/` and add that same URL to the allowed Redirect URLs.
4. Email and password sign-up is enabled in the app. If email confirmation is enabled in Supabase, users must confirm their email before signing in.

## Vercel frontend

1. Import the `ReactJs-Library/Task-manager` GitHub repository into Vercel.
2. Set the project root directory to the repository root, build command to `npm run build`, and output directory to `dist`.
3. Add these environment variables for Production (and Preview if desired):

   - `VITE_SUPABASE_URL` — the Supabase Project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` — the Supabase publishable key

4. Deploy the project, then add `vishalgandla.online` under **Project Settings → Domains**. Vercel will show the DNS records to add at the domain registrar. The included `vercel.json` serves the app at `/task/` and routes its assets correctly.

Vercel's Hobby plan and Supabase's Free plan are sufficient for a small personal app. Supabase Free projects can pause after a week without activity; resume the project from the Supabase dashboard if that happens.
