# Contact form setup

The form stores submissions in a private Supabase table and sends an email notification through Resend. It is not live until the setup below is complete.

## 1. Create the Supabase project

Create a Supabase project, install the Supabase CLI, then open PowerShell in this portfolio folder and link the project:

```powershell
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

`db push` creates the `contact_messages` table from `supabase/migrations`. Row-level security is enabled, and public visitors cannot read the stored messages. View submissions in the Supabase dashboard under **Table Editor → contact_messages**.

## 2. Configure email notifications

Create a Resend account, verify a sending domain, and create an API key. In PowerShell, set the function secrets (replace each example value):

```powershell
supabase secrets set RESEND_API_KEY=re_example CONTACT_EMAIL=you@example.com RESEND_FROM_EMAIL="Portfolio <contact@your-verified-domain.com>" ALLOWED_ORIGINS="https://your-site.example"
```

`ALLOWED_ORIGINS` must contain the exact website origin, including `https://` and any non-default port. For local testing, add the origin your local server uses, for example `http://127.0.0.1:5500`, separated by a comma.

Deploy the function:

```powershell
supabase functions deploy contact
```

Supabase supplies the function's project URL and service-role key on the server. **Never put the service-role key or Resend API key in HTML or JavaScript.**

## 3. Connect the portfolio

In the Supabase dashboard, copy the project URL and the project's public **anon** or **publishable** key into `portfolio-config.js`:

```js
window.PORTFOLIO_SUPABASE_CONFIG = {
    url: "https://YOUR_PROJECT_REF.supabase.co",
    anonKey: "YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY"
};
```

The public key is intended for browser use; the contact function performs the database write with its server-side key. Host the portfolio on the same origin configured in `ALLOWED_ORIGINS`. For local testing, use a local web server (such as VS Code Live Server) rather than opening the HTML as a `file://` page.

The form reports whether the message was saved and whether the email notification was sent. If email delivery fails after the database save, the message remains available in the Supabase table.
