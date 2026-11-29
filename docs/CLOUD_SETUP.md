# Turn on Cloud: accounts, sync and family sharing (about 5 minutes, free)

Without Cloud, Paalala still has **Log in / Sign up with a picture**, but the account lives only
on that phone. With Cloud, the same account works on every device, and you can share a family list.

## 1. Create a free Supabase project
1. Go to **supabase.com**, then **Start your project**, and sign in with GitHub.
2. Click **New project**. Name it `paalala`, choose a database password (save it somewhere),
   pick the region closest to you (e.g. *Southeast Asia (Singapore)*), then click **Create**.

## 2. Create the tables
1. In the project, open **SQL Editor**, then **New query**.
2. Copy everything in [`docs/supabase.sql`](supabase.sql), paste it, and click **Run**.
   You should see "Success". This creates the tables plus the security rules that let each person
   see only their own data and their family's shared list.

## 3. Allow your app's address
**Authentication → URL Configuration**:
- **Site URL:** `https://kenaya22.github.io/Paalala-Voice-Scheduler/`
- **Redirect URLs:** add the same address. This makes the "confirm your email" and
  "reset password" links open Paalala.

(Optional) **Authentication → Providers → Email**: turn off *Confirm email* if you don't want
people to confirm by email before their first log in.

## 4. Connect the app
Open **Project Settings → API** and copy two values:
- **Project URL** (looks like `https://abcd1234.supabase.co`)
- **anon public** key (a long text). This key is meant to be public; the security rules from
  step 2 protect the data.

Then choose **one** of these:

**A. For everyone using your link (recommended).** In GitHub, open the repo, then
**Settings → Secrets and variables → Actions → Variables → New repository variable**:
- `VITE_SUPABASE_URL` = the Project URL
- `VITE_SUPABASE_ANON_KEY` = the anon public key

Re-run the *Test, build & deploy* workflow. The published app and the downloads now use Cloud.

**B. Just on one phone.** In the app, go to **More → Account → Cloud (sync & family)**, paste both
values, and tap **Connect**.

## 5. Use it
- **Sign up** in the app. Your picture, items, budget and settings now sync to every device you
  log in on. Anything you made as a guest is kept and uploaded.
- **More → Family → Create** gives you a 6-letter code. Family members sign up, then tap **Join**
  and enter the code.
- Say **"Paalala kay Ben, bayad tubig bukas 9am"**. It goes to the shared list, marked *para kay Ben*.
  When anyone marks it done, everyone sees it.

Logging out of a cloud account saves everything to the cloud first, then removes it from that phone.
