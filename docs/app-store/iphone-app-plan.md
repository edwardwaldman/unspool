# iPhone app plan (draft)

A plan for putting Unspool in the App Store as a thin native shell around the existing site, written Dec 17, 2026.
Nothing has been installed, built or submitted. The App Review rules quoted below were read from Apple's
App Review Guidelines page on that date; check them again before submitting, because the in-app purchase rules in
particular have changed several times since 2024.

## What the app is

- A Capacitor (iOS) shell that loads https://www.unspool.cc in a WKWebView, plus a few native pieces the website
  can't do: the camera and Files picker as the first screen, Sign in with Apple, a "Share to Unspool" extension, push
  notifications through Apple's service, and Apple in-app purchase.
- One codebase: the Next.js app stays the product. The shell is a new folder (for example `ios/` next to `src/`) and a
  small bridge in the web app that turns on native behaviour only when `Capacitor.isNativePlatform()` is true.
- Why not a fully native app: the reel player, the upload pipeline, accounts and the owner panel already work on the
  web, and every fix ships to the app the moment it deploys, without a new App Review.

### The "repackaged website" risk (guideline 4.2)

Apple's 4.2 says an app "should include features, content, and UI that elevate it beyond a repackaged website."
A shell that only shows the site is the most common reason apps like this are rejected. What lifts it above that:

1. It opens on a native start screen (below), not the marketing home page.
2. Share to Unspool from Files, Mail, Safari and Photos, and "Open in Unspool" for PDFs, Word and PowerPoint files.
3. Sign in with Apple and Face ID-style native sheets instead of web forms.
4. Native push ("Your reels are ready") and haptics on the quiz.
5. No website chrome in the app: no site header or footer links to the pricing page, Terms footers, or "get the app"
   banners. Pages the app never needs (landing, guides, `/learn`, `/go`) are not reachable from inside it.

## Opening straight to upload

- The shell starts on a native-feeling start screen with three big choices: **Take a photo**, **Choose a file**
  (PDF, Word, PowerPoint, images: the formats the site already accepts) and **Type a topic**, plus "Your reels" for
  people who are signed in.
- Build it as a web route made for the shell (for example `/app/start`), rendered without the marketing header, and
  point the shell's start URL at it. The photo and file buttons call Capacitor's Camera and file-picker plugins and
  hand the file to the same upload code the site uses (`src/components/upload/`), so the pipeline, the free-reel
  rules and the anonymous upload token stay exactly as on the web.
- A signed-in person who opens the app lands in the Studio (as `/` already does on the web).

## Sign-up only after the first reel plays

This is how the site already works for signed-out visitors (upload without an account, the signed-out preview, then
"Sign up free to keep watching"), and it is also what Apple asks for: guideline 5.1.1(v) says "If your app doesn't
include significant account-based features, let people use it without a login."

- Keep the anonymous upload (the `unspool_anon` cookie): it works inside WKWebView as long as the shell keeps cookies
  (Capacitor does by default; test that the cookie survives the app being closed).
- Show the sign-up sheet only when the first reel's preview ends, with **Sign in with Apple** first, then Google, then
  email.
- After sign-up, `/api/auth/claim` attaches the anonymous reels to the account, as on the web.
- Account deletion must be reachable inside the app (5.1.1(v): "If your app supports account creation, you must also
  offer account deletion within the app"). The site's Manage account already has it; make sure the app shows it.

## Sign in with Apple (and Google) in the native shell

- Guideline 4.8: an app that offers Google sign-in for the primary account "must also offer as an equivalent option
  another login service" that limits data to name and email, lets people hide their email, and doesn't track them for
  ads. Sign in with Apple meets that, so it is required here.
- Use the native Apple sheet (a Capacitor Sign in with Apple plugin, which calls `ASAuthorizationAppleIDProvider`),
  not the web redirect: it returns an identity token, which the web app passes to Supabase with
  `supabase.auth.signInWithIdToken({ provider: "apple", token, nonce })`. Supabase's Apple provider then needs the
  app's bundle id added as an allowed client id (a dashboard setting for the owner).
- Google refuses OAuth inside embedded web views, so Google sign-in in the app must use either Google's native
  sign-in SDK (again giving an ID token for `signInWithIdToken`) or the system browser sheet
  (`ASWebAuthenticationSession`) returning to the app through a universal link. Don't open Google's page inside the
  WKWebView.
- Sign-ups from the app should send the same sign-up event the email form sends, so the owner panel counts them (see
  the visit log fix in the QA growth branch: Google and Apple web sign-ups were not counted either).

## Share to Unspool

Two pieces, cheapest first:

1. **"Open in Unspool"**: declare the document types the site accepts (PDF, Word, PowerPoint, plain text, images) in
   the app's Info.plist. Files, Mail and other apps then offer Unspool in their Open in / Share menus, and iOS launches
   the app with the file, which goes straight into the upload. No extension needed.
2. **A Share extension** for Safari pages, Photos and anything that shares a file or text: a small native screen
   ("Make reels from this?" with the file's name and a button). Share extensions have tight memory limits and can't
   reliably open their app, so the extension should save the file into a shared App Group container and either
   upload it itself in the background (using the signed-in session kept in a shared Keychain group) and tell the
   person "We'll notify you when your reels are ready", or ask them to open Unspool to finish. Start with the first
   piece; build the extension once the app is accepted.

## Push notifications

The site's web push needs the site added to the Home Screen. In the app use Apple's push service through Capacitor's
push plugin: the server stores an APNs device token next to the existing web push subscriptions and sends "Your
reels are ready" through APNs. The owner needs an APNs key from the Apple Developer account for this.

## Paying: Apple in-app purchase inside the app, Stripe on the web

### The rule

- Guideline 3.1.1: "If you want to unlock features or functionality within your app, (by way of example:
  subscriptions, in-game currencies, game levels, access to premium content, or unlocking a full version), you must use
  in-app purchase." Plus, Pro and Ultra (weekly and yearly) and the credit top-ups are all digital features, so inside
  the iPhone app they must be sold with Apple in-app purchase, not Stripe Checkout.
- Credits bought through in-app purchase "may not expire", and the app needs a **Restore Purchases** button.
- Guideline 3.1.3(b), Multiplatform Services: the app may let people use "content, subscriptions, or features they
  have acquired ... on other platforms or your web site ... provided those items are also available as in-app
  purchases within the app." So someone who subscribed on unspool.cc signs in and gets their plan in the app.
- Links out to the web checkout: in the United States storefront the guidelines now allow "buttons, external links,
  or other calls to action" to other ways to pay (3.1.1(a), 3.1.3). In every other storefront the app and its App
  Store page must not point people to Stripe or mention cheaper web prices, except through Apple's External Purchase
  Link entitlements where those exist.

### How it fits with the Stripe checkout

- **One record of what someone has.** The profile's plan and tier stay the single answer to "what can this account
  do". Stripe's webhook keeps writing it for web purchases; App Store Server Notifications (version 2), or a service
  such as RevenueCat that wraps them, write it for Apple purchases. Each profile also records where the plan was
  bought (`stripe` or `apple`), so the two never fight.
- **In the app, show Apple's prices and Apple's buy button.** The plan picker reads the products from StoreKit
  (prices in the person's currency) instead of the site's price table, and buys with StoreKit. The server checks the
  signed transaction from Apple before granting anything.
- **Never two subscriptions for one person.** Someone already on a Stripe plan sees "You're on Plus" in the app, not a
  buy button; someone on an Apple plan who signs in on the web sees "Manage in your Apple Account settings", not
  Stripe Checkout. Cancelling, refunds and the billing portal follow where they bought.
- **Prices.** Apple keeps 15% under the App Store Small Business Program (up to $1M a year in proceeds; the owner
  enrolls), so the same $3.99 a week earns less in the app. The app can either charge the same as the web or a bit
  more; the US storefront may also link to the web checkout, where the Stripe price applies.
- **What doesn't carry over.** The current web price test (Plus at $5.99 a week for new customers) can't run the
  same way in the App Store: Apple sets prices per product, so a test means two products in one subscription group
  and choosing which to show. And Apple's free trials start at 3 days, while the web trial is 1 day: an owner
  decision (a 3-day introductory offer in the app, or none).
- **Top-ups** become consumable in-app purchases (one product per pack), credited to the same balance as web
  top-ups.

## Steps, in order

1. Owner: Apple Developer Program membership, the bundle id, an App Store Connect record, Small Business Program
   enrollment, and the Sign in with Apple service id and key (Supabase's Apple provider needs them).
2. Build the shell: Capacitor iOS project, start URL to the app start screen, cookies kept, no site chrome in the app.
3. Native sign-in (Apple first, Google through the system browser sheet), and account deletion reachable in the app.
4. In-app purchase products in App Store Connect, StoreKit purchase and restore in the shell, App Store Server
   Notifications into the profile, and the "bought where" rules above.
5. "Open in Unspool" document types; then push through APNs; then the Share extension.
6. TestFlight with a few real students; then the listing in `listing.md` and App Review.
