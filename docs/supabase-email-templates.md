# Supabase email templates

Sign-up in the app is email + password, confirmed with a **6-digit code** typed into the sign-up popup
(`supabase.auth.verifyOtp({ email, token, type: "signup" })`). The visitor's picked file stays in the
page while they do this, so the confirmation email must carry the code itself (`{{ .Token }}`), not
only a link.

## Dashboard settings (project `ydlfimhjvvxejdpjgxuv`)

1. **Authentication → Sign In / Providers → Email**
   - **Confirm email: ON.** Without it `signUp` returns a session straight away and no code is sent
     (the app handles that too: it skips the code step).
   - **Email OTP length: 6.** The popup has exactly six boxes. 6 is the Supabase default, but check it:
     if it was changed to 8, codes won't fit.
   - **Email OTP expiration:** 3600 seconds (default) is fine. The popup's "Resend code" has a 30 s
     cooldown, matching Supabase's per-address resend limit.
2. **Authentication → Email Templates**: paste the four templates below (see "The templates").
3. **Authentication → Emails → SMTP Settings**: enable custom SMTP with Resend (Supabase's built-in
   sender is rate-limited to a few emails an hour and is not meant for production):

   | Field        | Value                                   |
   | ------------ | --------------------------------------- |
   | Host         | `smtp.resend.com`                       |
   | Port         | `465`                                   |
   | Username     | `resend`                                |
   | Password     | your Resend API key (`re_...`)          |
   | Sender email | `no-reply@unspool.cc` (a domain verified in Resend) |
   | Sender name  | `Unspool`                               |

   Then raise **Authentication → Rate Limits → emails sent per hour** to suit your traffic.

## Google sign-in

The sign-up popup also offers **Continue with Google**. If the visitor has already picked a file, the
app parks it in IndexedDB, sends them through Google with the return path `/?resume=1`, and uploads
the file automatically once they're back and signed in.

1. **Google Cloud Console → APIs & Services → Credentials → Create credentials → OAuth client ID**
   (type **Web application**). Set up the OAuth consent screen first if prompted.
   - Authorized JavaScript origins: `https://unspool.cc`
   - Authorized redirect URI: `https://ydlfimhjvvxejdpjgxuv.supabase.co/auth/v1/callback`
2. **Supabase → Authentication → Sign In / Providers → Google**: enable it and paste the client ID
   and client secret from step 1.
3. **Supabase → Authentication → URL Configuration**:
   - Site URL: `https://www.unspool.cc`
   - Redirect URLs: `https://www.unspool.cc/**` and `https://unspool.cc/**` only.
   - **Never** add `https://*.vercel.app/**`: anyone can deploy a site on vercel.app, and Supabase would then send
     sign-in codes and magic links to it, letting that site take over accounts. To test sign-in on a preview, add that
     one preview's exact URL for the test and remove it afterwards.

## The templates

All four account emails share the layout of every other Unspool email (logo, animated banner, headline, button), built
from `src/lib/email-layout.ts` by `npx tsx scripts/auth-email-templates.mts` into `brand/email/`. After changing the
layout or the wording, run the script again and paste the new HTML.

In **Authentication → Email Templates**, open each template, set the subject, paste the whole file as the body
(Source / HTML view) and save:

| Template             | Subject                                   | Body                               |
| -------------------- | ----------------------------------------- | ---------------------------------- |
| Confirm signup       | `Your Unspool code: {{ .Token }}`         | `brand/email/confirm-signup.html`  |
| Magic link           | `Your Unspool sign-in link`               | `brand/email/magic-link.html`      |
| Reset password       | `Reset your Unspool password`             | `brand/email/reset-password.html`  |
| Change email address | `Confirm your new Unspool email address`  | `brand/email/change-email.html`    |

`{{ .Token }}` is the 6-digit code and `{{ .Email }}` the address it was sent to. Don't add `{{ .ConfirmationURL }}`
to the sign-up email: opening a link confirms the account in a new tab, away from the popup that's holding the
visitor's file. The other three link with `{{ .ConfirmationURL }}`, Supabase's default, which lands on
`/auth/callback`.

The banners load from `https://www.unspool.cc/email/*.gif` (`public/email/`, drawn by `scripts/email-heroes/`), so they
show once that's deployed. Mail apps that don't play GIFs show the first frame, which is a finished picture.
