import type { Metadata } from "next";
import Link from "next/link";
import { LegalH3, LegalHeader, LegalSection, LegalSummary, LegalTable, LegalToc, type TocItem } from "@/components/legal/legal-doc";
import { MarketingPage } from "@/components/shell/marketing-page";
import { LIMITS } from "@/lib/config";
import { STRIKE_DAYS, STRIKE_LIMIT } from "@/lib/moderation";
import { onSite } from "@/components/analytics/site";

export const metadata: Metadata = onSite({
  title: "Privacy Policy",
  alternates: { canonical: "/privacy" },
  description:
    "What Unspool collects, feature by feature, why, which providers process it and where, what share links and Teams reveal, every cookie and storage key we use, how long we keep each kind of data, how AI and automated checks work, and how to exercise your privacy rights, including Do Not Sell or Share.",
  openGraph: { url: "/privacy", title: "Unspool Privacy Policy", description: "What Unspool collects, why, who processes it, how long it is kept, and your privacy rights.", siteName: "Unspool", type: "website", images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Unspool — One document into reels" }] },
});

const EFFECTIVE = "December 17, 2026";
/** One address for everything: privacy questions, requests, complaints and security reports. */
const CONTACT = "hello@unspool.cc";
const ANON_DAYS = LIMITS.anonymousRetentionDays;

const SECTIONS = [
  { id: "short-version", title: "The short version" },
  { id: "who-we-are", title: "Who we are, our role and how to reach us" },
  { id: "what-we-collect", title: "What we collect" },
  { id: "walkthrough", title: "Feature by feature: what happens to your data" },
  { id: "sources", title: "Where it comes from" },
  { id: "how-we-use", title: "How we use it" },
  { id: "processing-table", title: "Each processing activity at a glance" },
  { id: "legal-bases", title: "Legal bases (EEA, UK and Switzerland)" },
  { id: "ai-processing", title: "How AI processing works, and AI training" },
  { id: "automated-decisions", title: "Automated decisions: content checks, strikes and limits" },
  { id: "share-links", title: "Share links: what others can see" },
  { id: "teams", title: "Teams: what Managers and Members see" },
  { id: "operator-access", title: "Who at Unspool can see your information" },
  { id: "sharing", title: "Who we share it with: our providers" },
  { id: "disclosures", title: "Other disclosures and business transfers" },
  { id: "international", title: "International transfers" },
  { id: "cookies", title: "Cookies and storage on your device" },
  { id: "emails", title: "Emails and notifications" },
  { id: "retention", title: "How long we keep it" },
  { id: "deletion", title: "Deleting documents and your account" },
  { id: "security", title: "How we protect your information" },
  { id: "breaches", title: "If something goes wrong: breach notification" },
  { id: "others-data", title: "Other people’s information in your documents" },
  { id: "your-rights", title: "Your choices and controls" },
  { id: "requests", title: "How to make a privacy request" },
  { id: "eea-uk", title: "Your rights in the EEA, the UK and Switzerland" },
  { id: "us-privacy", title: "US state privacy rights" },
  { id: "ccpa-notice", title: "California notice at collection" },
  { id: "do-not-sell", title: "Do Not Sell or Share My Personal Information" },
  { id: "other-regions", title: "Canada, Australia, New Zealand, Brazil and elsewhere" },
  { id: "children", title: "Children and teenagers" },
  { id: "changes", title: "Changes to this policy" },
  { id: "contact", title: "Contact and complaints" },
] as const satisfies readonly TocItem[];

type SectionId = (typeof SECTIONS)[number]["id"];

const sec = (id: SectionId) => SECTIONS.findIndex((s) => s.id === id) + 1;

function Section({ id, children }: { id: SectionId; children: React.ReactNode }) {
  const n = SECTIONS.findIndex((s) => s.id === id);
  return (
    <LegalSection item={SECTIONS[n]} n={n + 1}>
      {children}
    </LegalSection>
  );
}

const Mail = ({ to }: { to: string }) => <a href={`mailto:${to}`}>{to}</a>;
const See = ({ id }: { id: SectionId }) => <a href={`#${id}`}>section {sec(id)}</a>;

export default function PrivacyPage() {
  return (
    <MarketingPage>
      <article className="prose-unspool legal-dense max-w-[760px] pt-14">
        <LegalHeader
          title="Privacy Policy"
          effective={EFFECTIVE}
          intro={
            <>
              <p className="mt-6">
                This policy explains what personal information Unspool collects when you use unspool.cc and anything we make available through it (the “Service”), what we do with it, which companies help us process it and where, what becomes visible to others when you share a reel or join a team, how long we keep each kind of information, how we protect it, and the choices and rights you have. It should be read together with our <Link href="/terms">Terms of Service</Link>, which use the same defined words (such as Document, Reel, Share Link and Team).
              </p>
              <p>
                “Personal information” (or “personal data”) means information that identifies, relates to or could reasonably be linked with you. It does not include information that has been de-identified or aggregated so that it can no longer be linked to you. This policy describes what the Service actually does today. Where we say we “may” do something, it is something the Service is built to do or that we do in particular situations, and the section explains when.
              </p>
            </>
          }
        />

        <LegalToc items={[...SECTIONS]} />

        <Section id="short-version">
          <ul>
            <li>Documents you upload, topics you type and text you paste are private to your account. Nobody else sees them, and we never publish them.</li>
            <li>A reel only becomes visible to others if you create a Share Link for it (anyone with the link can watch that one reel and, only if you turn it on, see your document’s title), or if you are a Team Manager and add the document to your Team’s training. You can turn a link off at any time (<See id="share-links" />, <See id="teams" />).</li>
            <li>We send your content to AI providers to check it against our content rules, read scans and photos, research typed topics, and write and voice your reels. We don’t use your documents to train AI models, and we don’t sell them (<See id="ai-processing" />).</li>
            <li>We don’t sell or share your personal information for advertising, and we don’t use advertising trackers, tracking pixels or third-party analytics. Our pages don’t load scripts from other companies (<See id="do-not-sell" />).</li>
            <li>We keep a first-party log of visits (including IP address) for 90 days, for security, abuse prevention and improving the product. Free-plan limits use a scrambled, one-way hash of your IP address instead of the address itself (<See id="what-we-collect" />).</li>
            <li>Card payments are handled by Stripe. We never see or store your card number.</li>
            <li>You can delete any document at any time, and delete your entire account from Manage account. Deleting removes the file, its extracted text, its scripts, audio, videos and Share Links. A few records are kept afterwards, without your login, for the reasons in <See id="deletion" />.</li>
            <li>Anonymous uploads that were never attached to an account or unlocked are deleted automatically after {ANON_DAYS} days.</li>
            <li>You have rights to access, correct, delete and export your information, and to object to some uses, wherever you live; <See id="requests" /> explains how to use them.</li>
          </ul>
        </Section>

        <Section id="who-we-are">
          <LegalSummary>Unspool, a business operated from Massachusetts in the United States, is responsible for your personal information (the “controller”). Email hello@unspool.cc about anything in this policy.</LegalSummary>
          <LegalH3>The controller</LegalH3>
          <p>Unspool (“Unspool”, “we”, “us”, “our”), a business operated from Massachusetts, United States, operates the Service at unspool.cc. For the purposes of data protection laws such as the EU and UK General Data Protection Regulation (GDPR), Unspool is the “controller” of the personal information described in this policy, and the companies listed in <See id="sharing" /> act as our processors (or, for Stripe and Google in some respects, as independent controllers under their own policies). Under US state privacy laws, we are the “business” that collects your personal information, and our providers are our “service providers” or “contractors”.</p>
          <LegalH3>Contact</LegalH3>
          <p>You can reach us about anything in this policy at <Mail to={CONTACT} />. We have not appointed a data protection officer, as we are not required to; privacy questions are handled directly by the people who run Unspool.</p>
          <LegalH3>If you are in the EEA, the UK or Switzerland</LegalH3>
          <p>We are based in the United States and have no office in Europe. If you are in the European Economic Area, the United Kingdom or Switzerland, contact us by email at <Mail to={CONTACT} /> about anything in this policy, including to exercise your rights. You can also complain to the data protection supervisory authority in the country where you live or work, or where you think a problem happened (<See id="eea-uk" />).</p>
          <LegalH3>When we act on someone else’s behalf</LegalH3>
          <p>When you upload a document that contains other people’s personal information, you decide what goes into it and why, and we process that information only to make your reels. For Unspool for Teams, the organization that runs a Team decides which training documents to share and uses the progress information it sees for its own purposes; questions about how an organization uses that information should go to the organization, and we will help it answer them. For that information, we act as the organization’s processor under our <Link href="/dpa">Data Processing Addendum</Link>.</p>
          <LegalH3>What this policy covers</LegalH3>
          <p>This policy covers the Service and our communications with you, including our website, the app, share pages, emails and notifications. It doesn’t cover third-party websites or services that we link to or that you use alongside Unspool (such as Google, Stripe’s own pages, or a social network where you post a Share Link), which have their own policies.</p>
        </Section>

        <Section id="what-we-collect">
          <LegalSummary>We collect what you give us (your account details, documents and settings), what we make for you (reels), payment and plan records from Stripe, and some information collected automatically (a visit log, hashed IP addresses for limits, and technical logs). We don’t collect your location, contacts, camera or microphone.</LegalSummary>
          <LegalH3>Account details</LegalH3>
          <ul>
            <li><strong>Email and password.</strong> Your email address and a password, which our authentication provider, Supabase, stores in hashed form; we never see it in plain text. We also keep whether and when your email address was confirmed, when you last signed in, and an internal account ID.</li>
            <li><strong>Google sign-in.</strong> If you sign in with Google, Google shares your email address and basic profile details (such as your name and profile picture) with our authentication provider, and those are kept with your login. We use the name only where described in this policy (for example, Team Managers may see it).</li>
            <li><strong>Apple sign-in.</strong> If you sign in with Apple, Apple shares an email address with our authentication provider: either your real one or, if you choose Hide My Email, a private relay address that forwards our emails to you. Apple may also share your name the first time you sign in, if you allow it. Both are kept with your login and used in the same way as a Google profile.</li>
            <li><strong>Display name.</strong> If you set a display name in Manage account, we keep it with your login.</li>
            <li><strong>Profile.</strong> A copy of your email address, your plan, and the settings described below, stored in our database.</li>
          </ul>
          <LegalH3>Sign-up choices and agreement to our terms</LegalH3>
          <ul>
            <li>When you sign up with email, we record when you agreed to the Terms and Privacy Policy, which version you agreed to, and whether you ticked the optional box to receive occasional product updates.</li>
            <li>If we ask you to agree to updated Terms, or when we first confirm your agreement after you sign up, we record which version you agreed to, when, how (on the sign-up form or through an update prompt), a hashed version of your network address and your browser’s user-agent string, as evidence of your agreement.</li>
          </ul>
          <LegalH3>Documents, topics and pasted text</LegalH3>
          <ul>
            <li>The files you upload (such as PDFs, Word and PowerPoint files, text files and images), their file name, type and size, and the text we extract from them, including text read from scanned pages or photos.</li>
            <li>Topics you type and text you paste, which we store as a small text file in place of an upload, together with a short title an AI model suggests for a typed topic, and the study notes researched from the web for it.</li>
            <li>Page and word counts, whether the document was shortened, processing status, number of attempts, error messages if something fails, and whether you stopped it.</li>
            <li>Documents can contain any kind of information, including personal information about you or others; you choose what to upload.</li>
          </ul>
          <LegalH3>Information we generate for you</LegalH3>
          <ul>
            <li><strong>Reels.</strong> For each document: a title, a classification of the kind of document it is (study, work or other, and whether it is a sensitive type such as a contract or medical document, so the scripts stick closely to its wording and its title is protected), the plan of reels, each reel’s title, hook, script, quiz and illustration descriptions, voiceover audio files with their timings, and, where enabled, rendered video files that include AI-generated illustrations and captions. Downloadable copies, if you request one when downloads are available.</li>
            <li><strong>Edits.</strong> If you edit a reel, the edit request you wrote and when.</li>
            <li><strong>Share Links.</strong> For each link: a random code, which reel and document it points to, whether it shows the document title, when it was created or revoked, and how many times it has been opened.</li>
            <li><strong>Progress.</strong> When you are signed in and watch one of your own reels or a Team’s training reel, a record that you watched it, when, and your first answer to its quiz and whether it was right.</li>
          </ul>
          <LegalH3>Instructions and settings</LegalH3>
          <p>Your reel style (on paid plans), the options you pick when sharing, Team names you create, and similar settings.</p>
          <LegalH3>Teams</LegalH3>
          <p>For Unspool for Teams: the Teams you create or join, your role, when you joined, the invite code (for Managers), the training documents added to each Team and who added them, and the progress records described above for those documents.</p>
          <LegalH3>Payment and plan information</LegalH3>
          <ul>
            <li>Payments are made on Stripe’s checkout pages. Stripe collects your card or other payment details, billing details and email, and handles them under its own privacy policy. We never receive or store your full card number.</li>
            <li>From Stripe we receive and store: your Stripe customer ID, whether you have a subscription, which plan (Plus, Pro or Ultra) it is and whether it is billed weekly or yearly, its status, when the current period starts and ends, whether you have used your one free trial, any credit allowance adjustment after a mid-week upgrade, and a record of each purchase (what it was for, the amount, the currency and a Stripe reference).</li>
            <li>To enforce one free trial per card, we store Stripe’s fingerprint for the card used to start a trial (a code Stripe gives for a card number; not the number, and it can’t be used to pay), with the trial’s subscription reference. To enforce one trial per account, we store a record that the account started a trial, with its subscription reference.</li>
            <li>If the site’s operator grants your account a plan without payment, we record that too.</li>
          </ul>
          <LegalH3>Usage and limit records</LegalH3>
          <ul>
            <li><strong>Credit ledger.</strong> To enforce plan limits we keep a ledger of reel credits reserved, returned and topped up, edit credits used and returned, and free reels unlocked, each with the document or reel it was for, the time, and (for top-ups) a Stripe reference. Free-plan limits are counted per account; signed-out previews are counted against a hashed network address.</li>
            <li><strong>Hashed IP address and usage log.</strong> When you upload, retry or try to join a team, we take your IP address (for IPv6, the block it belongs to), combine it with a secret value and run it through a one-way hash function. We store only the resulting scrambled code, with the document and in a short-lived usage log (which also records your account ID, the document and the time), and use it to enforce the daily upload, retry and join limits and prevent abuse. Our app does not store your raw IP address with your documents.</li>
            <li><strong>Rate-limit records.</strong> Short-lived records of actions such as starting documents, editing reels, opening checkout, opening share pages or sending a demo request, keyed by your account ID or a hashed network address, used to apply the limits described in the Terms.</li>
            <li><strong>Content strikes.</strong> When an upload, topic, paste or edit request is blocked by our content rules, a record with your account ID (or, if signed out, the hashed network address), the document and the time.</li>
          </ul>
          <LegalH3>Visit log</LegalH3>
          <p>We log visits to Unspool ourselves, without any third-party analytics. For each visit we record: a random visit ID; a random visitor ID from a cookie on your browser; your IP address; your approximate country (worked out from the IP address by our hosting provider); your browser’s user-agent string (which describes the browser and device type); the origin of the site that sent you here (only the website’s address, such as https://www.google.com, never the full page address); the page you landed on (its path, plus a “utm_source” campaign tag if the link had one, and no other part of the address, because other parts can carry private codes); how long the visit lasted; and the pages you open and actions you take, with their timing (for example, opening the sign-up form, starting an upload and the file’s extension, watching a reel, opening a share sheet, pressing an upgrade button, choosing a plan, canceling at checkout, allowing or blocking notifications, or finishing a game, with its score), and which version of a page or offer you were shown in a test (see “Tests of different versions” below). If you are signed in, we also record your account ID and email address with the visit, and whether the visit included a sign-up or a checkout. We keep this log for 90 days and then delete it automatically. We use it for security, to prevent abuse (such as one person creating many free accounts) and to improve the product. It is not sold and not used for advertising.</p>
          <LegalH3>Tests of different versions</LegalH3>
          <p>We sometimes test two versions of a page, a message or an offer against each other: for example a different headline, or a different weekly price for a plan after the free trial. Which version a browser gets is picked at random, not from who you are or what you do, and is kept the same for that browser with the random visitor ID in the unspool_vid cookie. Once you sign in, the versions you were given are also stored with your account, so your other devices show the same ones. We record which version each browser (and, once known, each account) was given and when, and, for tests of the paywall and prices, whether a checkout was opened, a trial was canceled or a payment was made, with its amount. The price that applies to you is always shown before you pay, and a test never changes the price of a subscription you already have.</p>
          <LegalH3>Referral</LegalH3>
          <p>If you arrive through the invitation on someone’s shared reel and then create an account, we record the code of the link that brought you, so we can understand how people find Unspool. When you create an account, we also keep with it where the first visit we have from that browser came from: the origin of the site that sent you (such as https://chatgpt.com), the page you landed on (its path and any “utm_source” tag), the app whose built-in browser it was opened in (such as TikTok, worked out from the user-agent) and when that visit was. Unlike the visit log, this stays with your account, so we can see which places bring people to Unspool; it is deleted when you delete your account.</p>
          <LegalH3>Push notifications</LegalH3>
          <p>If you turn on notifications, we store the push subscription your browser gives us (an address at your browser maker’s push service and the keys used to encrypt messages to it), linked to your account, with when it was created and when we last sent to it.</p>
          <LegalH3>Messages and demo requests</LegalH3>
          <ul>
            <li>If you email us, we keep the message, any attachments and our reply so we can help you.</li>
            <li>If you request a demo of Unspool for Teams, we collect your name, work email, company, team size and anything you write about what you would turn into reels, and send them to us by email and as a phone alert.</li>
            <li>If you report a shared reel, your email app sends us your message and email address.</li>
          </ul>
          <LegalH3>Server and request logs</LegalH3>
          <p>Like any website, our hosting and infrastructure providers (Vercel and Supabase) automatically log technical information about requests, such as IP address, browser type, the page or API requested, the time and any errors. Our authentication provider also keeps a log of sign-in events, which can include the IP address used. Our own servers log errors and warnings, which can include document and reel IDs. We use these logs to keep the Service running, debug problems and protect it from abuse.</p>
          <LegalH3>Cookies and device storage</LegalH3>
          <p>A small number of cookies and browser storage entries, all listed in <See id="cookies" />. We do not use advertising cookies, tracking pixels, session-replay tools or third-party analytics.</p>
          <LegalH3>What we don’t collect</LegalH3>
          <p>We don’t collect your precise location, contacts, photo library (other than images you choose to upload), microphone or camera input; our pages tell your browser not to allow camera, microphone or location access at all. We don’t ask for your date of birth, phone number, home address or government ID (Stripe may ask for billing details at checkout). We don’t buy personal information about you from data brokers, and we don’t combine your information with data from other websites for advertising.</p>
        </Section>

        <Section id="walkthrough">
          <LegalSummary>This section follows your information through each part of Unspool, from your first visit to deleting your account, so you can see exactly what is stored, where it goes and why.</LegalSummary>
          <LegalH3>Visiting the site</LegalH3>
          <p>When you open any page, our hosting provider handles the request and logs it, and works out your approximate country from your IP address. Our server gives your browser a signed anonymous cookie (so a preview you start can be kept with your browser) and, once the page has loaded, our own tracker starts a visit in your tab and sends the pages you open and actions you take to our visit log, which sets a random visitor cookie (<See id="what-we-collect" />, <See id="cookies" />). If you arrived through the invitation on someone’s shared reel, we remember which link it was for 30 days.</p>
          <LegalH3>Trying a preview without an account</LegalH3>
          <p>A preview document is stored with your browser’s anonymous ID and a hashed version of your network address, and the upload is counted in our usage log against that network. If you sign up or sign in in the same browser, the preview moves into your account and one upload is moved from the network’s tally to your account. Previews never attached to an account are deleted after {ANON_DAYS} days.</p>
          <LegalH3>Signing up with email</LegalH3>
          <p>You give us your email address and a password. Supabase stores the password in hashed form and emails you a six-digit code (through our email provider, Resend). We store, with your login, when you agreed to the Terms and Privacy Policy, which version, and whether you ticked the optional product-updates box. While you go to your inbox, the tab remembers that you are on the code step (for up to half an hour) and the email address you typed, in session storage on your device. When you enter the code, you are signed in with secure session cookies, any previews in this browser move into your account, the anonymous cookie is replaced with a fresh one, and a referral (if any) is recorded. Your agreement to our terms is recorded as described in <See id="what-we-collect" />.</p>
          <LegalH3>Signing up or in with Apple or Google</LegalH3>
          <p>Apple and Google sign-in send you to Apple or Google and back. If you had already picked a file, we park it in your browser’s storage (IndexedDB) during the trip, for up to 30 minutes, so the upload can continue when you return, and short-lived cookies remember which page to bring you back to and that you saw the notice that continuing means agreeing to our Terms and this policy (for up to 30 minutes). Google shares your email address and basic profile (name and picture) with Supabase, which creates or signs in your account; Apple shares your email address (or a private relay address) and, if you allow it, your name. For a new account, we record when you agreed, which version, and that you signed up with Apple or Google.</p>
          <LegalH3>Password resets, email changes and sign-in links</LegalH3>
          <p>When you start a sign-up, an Apple or Google sign-in, a password reset or an email change, your browser sets a cookie saying it asked for a sign-in link (for up to 24 hours), and another remembering the page to return to (for 15 minutes). When the link is opened in that browser, you are signed in straight away; if it is opened anywhere else, we show a confirmation page first, so nobody can be signed into an account without knowing it. An email change is confirmed through a link sent by email.</p>
          <LegalH3>Signing out</LegalH3>
          <p>Signing out removes this device’s notification subscription from your account, deletes any file parked in the browser and text drafts saved in the tab, ends your session on that device (your other devices stay signed in), and replaces the anonymous cookie, so the next person using the browser starts fresh. Player settings, saved reels, streaks and game scores stay in the browser until you clear them.</p>
          <LegalH3>Uploading a file</LegalH3>
          <ul>
            <li>Before the upload, our server checks your limits (using your account ID, a hashed version of your network address, our usage log and rate-limit records) and creates a document record with the file name, size, type, your account ID (or anonymous ID) and the hashed network address. Your browser then uploads the file directly into private storage at Supabase using a one-time signed upload link.</li>
            <li>Our server checks that the file really is the type it claims to be, then extracts the text on our own servers (for PDFs with a text layer, Word, PowerPoint, text and Markdown files). For photos and scanned PDFs, it sends the file (resized if a photo is large) to Anthropic to read the text.</li>
            <li>The extracted text is checked against our content rules by Anthropic. If it passes, it is saved with the document, and Anthropic plans the reels from the text and the file name.</li>
            <li>The credit ledger records the credits or Free Reels used. The visit log records that an upload started, with the file’s extension only.</li>
          </ul>
          <LegalH3>Typing a topic or pasting text</LegalH3>
          <ul>
            <li>What you type is stored in private storage as a small text file in place of an upload. While you type, the text is kept as a draft in your tab’s session storage until it is sent.</li>
            <li>For a short topic, Anthropic suggests a cleaner title straight away. The text is checked against our content rules. Then Anthropic researches the topic using its web search tool, which runs searches based on your topic, and writes study notes, which are saved with the document and checked against the content rules again.</li>
            <li>A long paste (a whole study guide, for example) is used as it is, without web research.</li>
          </ul>
          <LegalH3>Making reels</LegalH3>
          <ul>
            <li>Anthropic writes each reel’s script and quiz from the document’s text, its file name and the plan, and writes a short scene description for each moment of the reel.</li>
            <li>The spoken lines of each script (not the document) go to our voice provider to make the voiceover: ElevenLabs, or a standby if it is unavailable (OpenAI, until it retires its speech models, or Inworld, only if we switch it on). With OpenAI, the voice clip it returns is also sent back to OpenAI’s transcription service, together with the line, to time the captions to the words.</li>
            <li>The scene descriptions (not the document) go to fal.ai or Replicate to make illustrations. The illustrations, voiceover and captions are combined into a video on our servers, or on a video-rendering server we run with a cloud hosting provider if we switch that on, and stored in private storage.</li>
            <li>When the first reel of a signed-in document is ready, we email you a link and, if you turned on notifications, send a push notification that can include the document’s title.</li>
          </ul>
          <LegalH3>Watching reels</LegalH3>
          <p>Your reels are served from private storage through signed links that expire after about an hour. When you are signed in and watch one of your reels (or a Team’s training reel), we record that you watched it and your first quiz answer. Your player settings (such as mute, speed, background music and whether to use your device’s voice), the reels you heart and where you were in a reel are stored only on your device. The visit log records which reel number you viewed.</p>
          <LegalH3>Editing a reel and choosing a reel style</LegalH3>
          <p>An edit request is checked against our content rules, saved with the reel, and sent to Anthropic with the reel’s current script so it can be rewritten; the new script is voiced and illustrated as above. The draft of your request is kept in the tab until you send it. Your reel style is saved on your profile.</p>
          <LegalH3>Sharing a reel</LegalH3>
          <p>Creating a Share Link stores a random code, the reel and document it points to, and whether the title is shown. When someone opens the link, we count a view (at most one per network connection a day, using a hashed network address), sign the reel’s media for about 20 minutes, and log the visit like any other visit to our site. Link previews in messaging apps fetch the page’s title and image, which show the reel’s hook.</p>
          <LegalH3>Joining or running a Team</LegalH3>
          <p>Joining records your membership and role; join attempts are counted in our usage log with your account ID and a hashed network address. Managers see the information described in <See id="teams" />.</p>
          <LegalH3>Turning on notifications</LegalH3>
          <p>Your browser asks for permission. If you allow it, your browser gives us a push subscription, which we store with your account (up to 10 devices; the oldest is dropped after that), and we send a welcome notification to that device. Notifications travel through your browser maker’s push service, encrypted as the Web Push standard requires.</p>
          <LegalH3>Paying</LegalH3>
          <p>When you choose a plan or a top-up, we create (or reuse) a customer record at Stripe with your email address and your Unspool account ID, and open a Stripe checkout page that carries your account ID, the plan or pack and, if you started from a document, that document’s ID. You enter your card and billing details on Stripe’s page, not ours. Stripe then tells us what you bought and keeps us updated about your subscription, and we store the plan, status, dates and a purchase record. For a trial, Stripe gives us your card’s fingerprint so we can check it hasn’t been used for a trial before.</p>
          <LegalH3>Games, daily review and streaks</LegalH3>
          <p>Game settings, daily game results, best scores, your study streak and your daily review choice are stored only in your browser. The visit log records that you played and your score, and whether you answered a daily review question right.</p>
          <LegalH3>Requesting a demo of Unspool for Teams</LegalH3>
          <p>The details you enter are emailed to us through Resend and, if we have set it up, sent to our phone as a short alert through Twilio (text message) or ntfy (push alert), including your company, team size, name and work email. Requests are limited per hashed network address.</p>
          <LegalH3>Deleting</LegalH3>
          <p>What deleting a document or your account removes, and what is kept, is explained in <See id="deletion" />.</p>
        </Section>

        <Section id="sources">
          <LegalSummary>Most information comes from you or your device. The rest comes from Stripe, Apple or Google (if you sign in with them), our AI providers and, occasionally, other users.</LegalSummary>
          <ul>
            <li><strong>You</strong>, when you create an account, upload documents, type topics, write edit requests, share reels, join or run a Team, pay, request a demo or contact us;</li>
            <li><strong>Your device and browser</strong>, automatically, when you visit or use the Service (<See id="what-we-collect" />);</li>
            <li><strong>Our hosting provider</strong>, which tells us your approximate country based on your IP address;</li>
            <li><strong>Stripe</strong>, about your payments, subscription, trial and card fingerprint;</li>
            <li><strong>Google</strong>, if you choose to sign in with Google;</li>
            <li><strong>Apple</strong>, if you choose to sign in with Apple;</li>
            <li><strong>Other users</strong>, only in the sense that a document someone else uploads may mention you, that a Team Manager may invite you or add training you watch, or that you may arrive through someone’s Share Link; and</li>
            <li><strong>Our AI providers</strong>, which return the content-check results, transcriptions, research notes, scripts, audio, caption timings and images generated from your content.</li>
          </ul>
        </Section>

        <Section id="how-we-use">
          <LegalSummary>We use your information to run Unspool: to make and show your reels, take payments, keep the Service safe, fix problems, understand how it is used, and talk to you. We don’t use it for advertising.</LegalSummary>
          <p>We use personal information only to run Unspool. Specifically, to:</p>
          <ul>
            <li>create and secure your account, sign you in, confirm your email address with a code, reset your password and change your email address;</li>
            <li>store your documents and turn them into reels: check them against our content rules, extract the text, research typed topics, plan the reels, write scripts and quizzes, generate voiceovers, captions, illustrations and videos, and apply your edits and reel style;</li>
            <li>show you your library, feed and studio, remember which reels are available to you, run the free queue, and serve reels through Share Links you create and Teams you run;</li>
            <li>run Unspool for Teams: manage memberships and invite codes, show training to Members and show progress to Managers;</li>
            <li>process payments, manage subscriptions, trials and credits, enforce one trial per account and per card, respond to refunds and payment disputes (including by giving Stripe evidence of your purchases and use), and keep records we need for accounting and tax;</li>
            <li>enforce upload, credit, rate and other limits, our content rules and our Terms, and detect and prevent fraud, abuse, duplicate accounts and security incidents;</li>
            <li>keep a record that you agreed to our Terms and Privacy Policy, and which version;</li>
            <li>diagnose and fix errors, monitor performance, repair reels that were saved without a voiceover, and keep the Service reliable;</li>
            <li>understand, in aggregate and through the visit log, how people find and use Unspool so we can improve it (for example, which pages lead to sign-ups, where people stop, or how many people open shared reels);</li>
            <li>send you service emails (such as sign-up codes, password resets, “your reels are ready” messages and important notices about the Service or your account), send push notifications you turned on, and respond to your messages;</li>
            <li>if you opted in, send you occasional product updates, which you can stop at any time, and occasionally send important announcements to all account holders, with an unsubscribe link;</li>
            <li>respond to demo requests for Unspool for Teams;</li>
            <li>establish, exercise or defend legal claims; and</li>
            <li>comply with the law and respond to lawful requests.</li>
          </ul>
          <p>If we want to use personal information for a purpose that isn’t compatible with the ones above, we will tell you first and, where the law requires, ask for your consent. We do not use your documents or reels for advertising, and we do not build advertising profiles.</p>
        </Section>

        <Section id="processing-table">
          <LegalSummary>This table lists each thing we do with personal information, the information involved, why, the legal basis we rely on under the GDPR, and how long we keep it.</LegalSummary>
          <LegalTable
            head={["Activity", "Information", "Purpose", "Legal basis (GDPR)", "How long"]}
            rows={[
              ["Accounts and sign-in", "Email, hashed password, Google or Apple profile (if used), display name, sign-in times and IP in sign-in logs, session cookies", "Create and secure your account", "Contract", "Until you delete your account; sign-in logs per our provider’s settings"],
              ["Recording agreement to our terms", "Version, time, method, hashed network address, browser user-agent; product-updates choice", "Evidence of agreement; honoring your email choice", "Legal obligation and legitimate interests (evidence); consent (product updates)", "Until you delete your account"],
              ["Signed-out previews", "Document, anonymous ID, hashed network address", "Let you try Unspool before signing up", "Legitimate interests", `${ANON_DAYS} days unless attached to an account`],
              ["Making reels", "Documents, topics, pasted text, extracted text, research notes, scripts, audio, images, videos, edit requests, reel style", "Provide the Service you asked for", "Contract (and explicit consent for any special-category data you choose to upload)", "Until you delete the document or your account"],
              ["Content checks and strikes", "Text you upload, type, paste or write as an edit; strike records", "Keep the Service safe and lawful; meet our providers’ policies", "Legitimate interests; legal obligation where illegal content is involved", "Strike records about 31 days"],
              ["Share Links", "Link code, reel, title setting, view counts, hashed network address for view counting", "Show a reel to people you choose; count views", "Contract", "Until you delete the document or your account; view-count records 2 days"],
              ["Teams", "Membership, role, display name, masked email, progress and quiz answers on training", "Run Teams for organizations", "Contract (with you); the organization’s legitimate interests for the progress it sees", "Until you leave, the Team is deleted, or you delete your account"],
              ["Payments, trials and credits", "Stripe customer ID, plan, status, dates, purchases, card fingerprint for trials, credit ledger", "Take payments and enforce plan rules", "Contract; legal obligation (accounting and tax); legitimate interests (preventing trial and free-plan abuse)", "See the retention table in section " + sec("retention")],
              ["Free-plan and abuse limits", "Hashed network address, usage log, rate-limit records", "Enforce limits and prevent abuse", "Legitimate interests", "Usage log 3 days (upload records for the life of the account); rate-limit records 2 days"],
              ["Visit log", "IP address, approximate country, user-agent, referrer origin, landing page, pages and actions, visit and visitor IDs, account ID and email if signed in", "Security, abuse prevention, improving the product", "Legitimate interests", "90 days; scrubbed of your email, account ID and IP when you delete your account"],
              ["Tests of different versions", "Visitor ID; which version each browser or account was given, and when; for paywall and price tests, whether a checkout was opened, a trial was canceled or a payment was made, with its amount", "Compare versions of pages and offers, and keep showing you the same one", "Legitimate interests", "Kept for the test results; unlinked from your account when you delete it"],
              ["Where your account came from", "Referrer origin, landing page and campaign tag, in-app browser name and time of the first visit from the browser you signed up in; share-link code if you came through one", "Understand which places bring people to Unspool", "Legitimate interests", "Until you delete your account"],
              ["Notifications", "Push subscription; notification content", "Send notifications you turned on", "Consent", "Until you turn them off, sign out, the subscription stops working, or you delete your account"],
              ["Service emails", "Email address; email content", "Account emails, “ready” messages, important notices", "Contract and legitimate interests", "Delivery records per our email provider’s settings"],
              ["Product updates and announcements", "Email address, opt-in choice, unsubscribe list", "Send updates you asked for and important announcements", "Consent (updates); legitimate interests (announcements)", "Opt-in until withdrawn; unsubscribe list kept so we don’t email you again"],
              ["Demo requests", "Name, work email, company, team size, notes", "Respond to your request", "Legitimate interests (and steps before a contract)", "As long as needed to respond and follow up"],
              ["Support", "Your messages and our replies", "Help you", "Contract and legitimate interests", "As long as needed, then a reasonable period in case you follow up"],
              ["Operator access and admin log", "Account lists, document lists, visit log, records of admin actions", "Run, support and protect the Service", "Legitimate interests", "Admin action records kept as a security record"],
              ["Legal claims and requests", "Whatever is relevant", "Defend claims, comply with the law", "Legal obligation and legitimate interests", "As long as the matter requires"],
            ]}
          />
        </Section>

        <Section id="legal-bases">
          <LegalSummary>If you are in the EEA, the UK or Switzerland, we process your information because we need it to provide the Service you signed up for, because the law requires it, because we have a legitimate interest that doesn’t override your rights, or because you agreed.</LegalSummary>
          <ul>
            <li><strong>Contract.</strong> Most processing is needed to provide the Service under our Terms: your account, making and storing reels, sharing, Teams, payments and service emails. If you don’t give us the information this needs (such as an email address or the document you want turned into reels), we can’t provide that part of the Service.</li>
            <li><strong>Legal obligation.</strong> We keep purchase records for accounting and tax, respond to lawful requests, and handle illegal content as the law requires.</li>
            <li><strong>Legitimate interests.</strong> We rely on our legitimate interests in running a secure, reliable and affordable service, preventing fraud and abuse of the free plan and trials, understanding how Unspool is found and used, keeping evidence of agreements, and defending legal claims. We use hashing, short retention periods and access limits to reduce the impact on you, and we don’t use this information for advertising. You can ask us for details of the balancing test and object at any time (<See id="eea-uk" />).</li>
            <li><strong>Consent.</strong> We rely on your consent for optional product-update emails and push notifications. You can withdraw it at any time, without affecting what happened before.</li>
            <li><strong>Storage on your device.</strong> The cookies and storage we use are strictly necessary for the service you asked for, or remember settings at your request (<See id="cookies" />).</li>
          </ul>
          <LegalH3>Special categories of data</LegalH3>
          <p>Documents you upload may contain special categories of data (such as health information, religious beliefs or political opinions) about you or others. We process such content only because you chose to upload it to be turned into reels for you, and only for that purpose; where the GDPR requires a separate condition, we rely on your explicit consent, given by choosing to upload the document for this purpose, which you can withdraw at any time by deleting it. Please don’t upload other people’s sensitive information unless you have the right to (<See id="others-data" />). The document classification described in <See id="what-we-collect" /> is about the document (for example, that it looks like a contract or a medical leaflet), not about you, and we use it only to make the reels more careful.</p>
        </Section>

        <Section id="ai-processing">
          <LegalSummary>Several AI providers each receive only what they need: Anthropic gets the document text to check, read, research and write; the voice providers get only the spoken lines; the image providers get only short scene descriptions. We don’t use your documents to train AI.</LegalSummary>
          <p>Generating reels means sending parts of your content to AI providers that work on our behalf. Here is exactly what goes where:</p>
          <ul>
            <li><strong>Content check.</strong> Before anything else, we send the text you uploaded, typed or pasted (and every edit request, and the notes researched for a topic) to Anthropic’s Claude models to check it against our content rules. Long documents are sent in pieces.</li>
            <li><strong>Reading the document.</strong> We extract text from most files on our own servers. If a PDF looks scanned, or you upload a photo, we send the file itself (a photo may be resized and converted first) to Anthropic’s Claude models to read the text from the image.</li>
            <li><strong>Researching a topic.</strong> For a short typed topic, we send what you typed to Anthropic, whose model searches the web using Anthropic’s web search tool and writes study notes. We also send the topic to Anthropic to suggest a cleaner title.</li>
            <li><strong>Planning and writing.</strong> We send the extracted text or notes (up to your plan’s length limit) and the file name to Anthropic’s Claude models, which plan the reels and write each script, quiz and scene description. If you edit a reel, we also send your edit request and the reel’s current script.</li>
            <li><strong>Voiceover.</strong> We send each script’s spoken lines, but not your original document, to our text-to-speech providers to produce the audio. ElevenLabs is our main voice; if it is unavailable, or if we change providers in our settings, a line goes to OpenAI (until OpenAI retires its speech models) or to Inworld (only if we switch it on). When OpenAI produces the voice, we send the resulting clip and its line back to OpenAI’s transcription service to time the captions.</li>
            <li><strong>Illustrations.</strong> We send the AI-written scene descriptions, with a fixed style instruction, but not the document itself, to our image-generation provider (fal.ai or Replicate) to create illustrations. These are combined with the voiceover and captions into a video, which we store in your account.</li>
            <li><strong>Your device.</strong> If a reel has no generated voiceover, the player can read the script aloud using your device’s built-in text-to-speech voice. Depending on your device and browser, that voice may be provided by your operating system or browser vendor. Animated scenes, diagrams and background music are drawn and played on your device.</li>
          </ul>
          <LegalH3>Training</LegalH3>
          <p>We do not train AI models, and we do not use your documents, extracted text, edit requests or reels to train or improve any AI model. We use our providers&apos; paid API services, which process your data to return results to us. Anthropic&apos;s and OpenAI&apos;s published API terms say they don&apos;t use data sent through their APIs to train their models by default. The standard terms of some voice providers (ElevenLabs, and Inworld if we switch it on) let them use the lines they receive to improve their models unless the customer opts out where that is offered; we choose the most restrictive setting available to us (<See id="sharing" />). Providers may keep data for a limited period for purposes such as abuse and safety monitoring or as required by law. Each provider&apos;s own terms and privacy policy explain the details.</p>
          <LegalH3>Accuracy</LegalH3>
          <p>Reels are generated automatically and can contain mistakes, including mistakes about people mentioned in a document or in research notes. If a reel misstates something about you, you can delete the document, ask the person who shared it to revoke the link, or contact us. See the <Link href="/terms#ai-output">Terms</Link> for more on relying on AI output.</p>
        </Section>

        <Section id="automated-decisions">
          <LegalSummary>Some decisions are made automatically: an AI check can block an upload, enough blocks pause uploads, and limits can refuse an action. You can always ask a person to review a decision.</LegalSummary>
          <p>Turning documents into reels is automated, and so are a few decisions that affect what you can do:</p>
          <ul>
            <li><strong>Content checks.</strong> An AI model (Anthropic’s Claude) decides whether what you upload, type, paste or write as an edit request breaks our content rules. If it does, the document or edit is refused.</li>
            <li><strong>Strikes and pauses.</strong> Each refusal is recorded as a strike against your account (or, when signed out, against signed-out uploads from your network). If {STRIKE_LIMIT} strikes are recorded within {STRIKE_DAYS} days, uploads are paused automatically until fewer than {STRIKE_LIMIT} strikes remain within the last {STRIKE_DAYS} days. A blank answer from the check, or a block caused only by research notes, is not counted as a strike.</li>
            <li><strong>Limits.</strong> Our systems automatically decide whether you have credits or Free Reels left, whether an upload is over a daily, network or rate limit, and whether a trial is allowed (one per account and per card). If a check can’t be completed, the action is refused rather than allowed.</li>
          </ul>
          <p>We don’t believe these decisions produce legal or similarly significant effects on you: they limit your use of a study tool, and you keep access to the reels you already have. We do not make decisions about you based solely on automated processing that would. Even so, <strong>you can always ask for a person to review an automated decision</strong>: email <Mail to={CONTACT} /> from the address on your account with the name of the document, roughly when it happened and why you think it was wrong. A person will look at it and, if the check or limit was applied by mistake, remove the strike or correct the record. You can also tell us your point of view and contest the decision under the rights described in <See id="eea-uk" />.</p>
        </Section>

        <Section id="share-links">
          <LegalSummary>A shared reel can be watched by anyone with its link. It shows the reel and, only if you turn it on, your document’s title, but never your file, your name or your email.</LegalSummary>
          <p>Your reels are private until you share one. When you create a Share Link, anyone who has the link can open a public page and watch that reel without an account. That page shows:</p>
          <ul>
            <li>the reel’s title, hook, script, captions and quiz, its voiceover and its video;</li>
            <li>your document’s title, only if you turn that option on (it is off by default and can’t be turned on for a document classified as sensitive); and</li>
            <li>an invitation to try Unspool and a link to report the reel.</li>
          </ul>
          <p>It does not show your file, its file name, your other reels, how many reels the document has, when you uploaded it, whether it was classified as sensitive, your account, your email address or your name. Links to the audio and video on that page expire about 20 minutes after the page is opened and are renewed when it is opened again. We count views (at most one per network connection a day) and show you the count; we don’t tell you who watched, and we don’t record viewers’ identities against the link (viewers’ visits are covered by the visit log in <See id="what-we-collect" />, like any other visit).</p>
          <p>Share Links are not listed by us, and we ask search engines not to index share pages, but anyone with a link can forward it, and social networks and messaging apps may fetch the page to show a preview with the reel’s hook. You can revoke a link at any time, after which the page stops working at once and its media soon after; deleting the document or your account revokes all of its links. We can’t recall copies that viewers have already downloaded, recorded or screenshotted. Please check what a reel reveals about the underlying document, and about other people, before you share it.</p>
        </Section>

        <Section id="teams">
          <LegalSummary>If you join a Team, its Managers can see your name (or a masked email), a masked email address and your progress on the Team’s training reels, and nothing else in your account.</LegalSummary>
          <ul>
            <li><strong>What Managers see.</strong> For each Member: the display name on the Member’s account (or the name from Google sign-in, if they have one; otherwise the masked email), a masked email address (for example, the first one or two characters and the domain), their role, when they joined, and, for each training document, how many of its reels they watched, how many quiz questions they answered and how many they got right (only the first answer to each quiz counts).</li>
            <li><strong>What Managers don’t see.</strong> Your full email address, your other documents and reels, your plan, your payments, your visit log or anything else in your account.</li>
            <li><strong>What Members see.</strong> The Team’s name, the number of members, the training list (with each document’s title, not its file name, page count or upload date) and their own progress.</li>
            <li><strong>Before you join.</strong> The invite page names the Team and asks you to confirm before anything is shared with its Managers.</li>
            <li><strong>Leaving.</strong> You can leave a Team at any time, and Managers can remove you. Your progress records stay linked to the training reels until the reels, the document or your account is deleted.</li>
            <li><strong>The organization’s role.</strong> The organization running a Team decides what training to share and how it uses the progress it sees, and it is responsible for telling you about that and having a lawful basis for it. Ask the organization if you have questions about how it uses your progress; we will help it answer them. We handle Team progress for the organization under our <Link href="/dpa">Data Processing Addendum</Link>.</li>
          </ul>
        </Section>

        <Section id="operator-access">
          <LegalSummary>Unspool is run by a small team. The person who operates it can see account and document lists and the visit log in an admin panel, and can open a document’s reels to help, fix or protect the Service. That access is protected and logged.</LegalSummary>
          <p>Our admin panel is available only to the person who operates Unspool, after signing in to the owner account, which is checked on the server on every request. Actions that change an account or the site also need a fresh confirmation (a passkey such as Face ID, or a sign-in in the last few minutes). It shows:</p>
          <ul>
            <li>accounts, with their email address, sign-in method, plan and any plan we granted, and current subscribers with their plan, billing interval, status and renewal date;</li>
            <li>documents, with their file name, the account they belong to, their status, error details and the status of each reel, and a read-only view of a document’s reels;</li>
            <li>the visit log, including IP addresses and email addresses, and a lookup that shows which accounts have used the same IP address (used to spot one person creating many free accounts); and</li>
            <li>overall statistics, such as trial and subscription outcomes.</li>
          </ul>
          <p>From the panel, the operator can grant or remove a plan, delete an account (using the same full deletion as your own “Delete account”), take down a Share Link, switch site-wide free limits on or off, send a test email or an email to account holders, and run test documents. Actions that change an account or the site need a fresh confirmation and are recorded in an admin log with the operator’s account, the action, the affected account where there is one, the time and a hashed network address.</p>
          <p>We use this access only to run, support, debug and protect the Service, to check content against our rules, to investigate abuse or a report we received, to answer your requests and to comply with the law. We do not browse people’s documents for any other reason.</p>
        </Section>

        <Section id="sharing">
          <LegalSummary>We use a small number of providers to run Unspool. Each gets only what it needs to do its job for us, under contracts that limit what it may do with it. None of them may use your information for their own advertising.</LegalSummary>
          <p>We don’t sell your personal information and we don’t give it to advertisers or data brokers. To run the Service we rely on the providers below. They process information on our behalf (as processors or service providers), under their terms and data-processing agreements, and only for the purpose described. Where a provider offers settings that limit how long it keeps data or whether it may use it to improve its own products, we use the most restrictive settings available to us.</p>
          <LegalTable
            head={["Provider", "What it does for us", "Information it receives", "Where"]}
            rows={[
              ["Vercel", "Hosts the website and app, runs our server code and delivers pages", "Every request to unspool.cc: IP address, browser user-agent, the page or API called, cookies, and the content of requests and responses (for example a document’s reels when you open them); short-lived server logs", "United States, with content delivered from a global network"],
              ["Supabase (database, sign-in and file storage, on Amazon Web Services)", "Stores accounts and all Service data; runs sign-in", "Account details (email, hashed password, Google profile if used, display name), sign-in records, documents, extracted text, reels, voiceovers, images, videos, usage and billing records, Teams data, the visit log and everything else in our database", "United States (AWS us-east-1)"],
              ["Anthropic (Claude)", "Reads documents and photos (including text recognition), researches typed topics on the web, plans and writes reels, carries out edit requests, checks content against our rules", "File names, the text of your documents (and, for scans and photos, the pages and images themselves), typed topics and pasted text, research notes, edit requests and the content of reels being written", "United States"],
              ["Web search (through Anthropic’s web search tool)", "Finds sources for typed topics", "Search queries built from the topic you typed (not your account or other documents)", "United States"],
              ["OpenAI", "Turns script lines into speech when it stands in for our main voice (until it retires its speech models); times the words in that speech so captions match it", "The lines of the reel’s script to be spoken, and the generated audio for timing", "United States"],
              ["ElevenLabs", "Our main voice provider: turns script lines into speech", "The lines of the reel’s script to be spoken", "United States"],
              ["Inworld AI (standby voice, only if we switch it on)", "Turns script lines into speech when our main voice is unavailable", "The lines of the reel’s script to be spoken", "United States, and other countries where it operates"],
              ["fal.ai or Replicate (image generation)", "Draws images for rendered reel videos", "Short image descriptions written for each beat of a reel (these describe the topic, not you, and contain no account information)", "United States"],
              ["Stripe", "Takes payments, runs subscriptions, trials and the billing portal, screens for fraud", "Your email, name and billing details you give Stripe, payment card or other payment method (entered on Stripe’s pages, never ours), purchase history, IP address and device information Stripe collects for fraud prevention", "United States, with processing in other countries where Stripe operates"],
              ["Resend", "Sends our emails and receives email sent to our addresses", "Your email address and the content of the email (for example a “your reels are ready” message, an announcement, or your message to us)", "United States"],
              ["Google (only if you sign in with Google)", "Confirms your identity", "That you are signing in to Unspool; Google then shares with us your name, email address and profile picture link", "Google’s locations"],
              ["Apple (only if you sign in with Apple)", "Confirms your identity; forwards our emails if you use Hide My Email", "That you are signing in to Unspool; Apple then shares with us your email address (or a private relay address) and, if you allow it, your name; emails we send to a relay address pass through Apple", "Apple’s locations"],
              ["Twilio and ntfy (alerts to the operator only)", "Send the operator short alerts (for example when uploads fail, or a new demo request with the requester’s name, work email and company)", "Alert text; for demo requests, the contact details you entered", "United States"],
            ]}
          />
          <p>Some of these providers use their own sub-processors (for example, Supabase and Vercel use cloud infrastructure providers). Their current lists are published on their websites. If we add or replace a provider that receives personal information, we will update this table.</p>
          <p><strong>What our AI and voice providers may do with your content.</strong> We don’t use your documents or reels to train AI models. The provider that reads your documents and writes your reels (Anthropic) is used through its business API, whose terms say it doesn’t train its models on what we send, and so is OpenAI. Our voice providers receive only the lines to be spoken, and our image providers only short descriptions of the images to draw, never your file. The standard terms of ElevenLabs (our main voice) and Inworld let them use what they receive to improve their models unless the customer opts out where that is offered; as with every provider, we choose the most restrictive setting available to us. Providers may keep what they receive for a limited time to run their service, detect abuse or comply with the law, as their own policies explain. We send each one only what its task needs.</p>
        </Section>

        <Section id="disclosures">
          <LegalSummary>Apart from our providers, we share personal information only when you ask us to, when the law requires it, to protect people and the Service, or as part of a sale of the business. We never sell it.</LegalSummary>
          <LegalH3>When you choose to share</LegalH3>
          <p>When you create a Share Link, the reel becomes visible to anyone with the link (see <See id="share-links" />). When you join a Team, its Managers see what <See id="teams" /> describes. When you send us a message, we see what you send.</p>
          <LegalH3>Legal requirements</LegalH3>
          <p>We may disclose information if we believe in good faith that it is reasonably necessary to: comply with a law, regulation, court order, subpoena, warrant or other legal process; respond to a lawful request from a public authority, including to meet national security or law-enforcement requirements; or enforce our Terms. Where we are allowed to and it is practical, we will tell you before disclosing information about you in response to a legal demand, so that you can object, unless doing so would be unlawful, would put someone at risk, or would hinder an investigation of wrongdoing. We review demands for legal validity and disclose only what is required.</p>
          <LegalH3>Protecting people and the Service</LegalH3>
          <p>We may disclose information when we believe it is reasonably necessary to prevent or respond to fraud, abuse, security threats, illegal activity or technical problems; to protect the rights, property or safety of Unspool, our users or the public; or in an emergency involving a risk of death or serious physical harm. This includes reporting child sexual abuse material to the authorities and organizations the law requires, and sharing information with payment networks and Stripe to resolve disputes and chargebacks.</p>
          <LegalH3>Professional advisers</LegalH3>
          <p>We may share information with our lawyers, accountants, auditors and insurers, under a duty of confidentiality, when we need their advice or services.</p>
          <LegalH3>Business transfers</LegalH3>
          <p>If Unspool is involved in a merger, acquisition, financing, reorganization, bankruptcy, sale of assets or similar transaction, or steps towards one, personal information may be disclosed in due diligence and transferred as part of the transaction. The recipient would be bound to use it in line with this policy, or would tell you about any material changes and the choices you have, as the law requires.</p>
          <LegalH3>With your consent</LegalH3>
          <p>We may share information for other purposes if you ask us to or agree to it.</p>
          <LegalH3>Aggregated or de-identified information</LegalH3>
          <p>We may share statistics that don’t identify you or anyone else (for example, how many reels were made last month). Where we hold de-identified information, we won’t attempt to re-identify it, except to check that our de-identification works.</p>
        </Section>

        <Section id="international">
          <LegalSummary>Unspool is run from the United States and our providers mainly process data there. If you use Unspool from another country, your information is transferred to the US, under the safeguards described here.</LegalSummary>
          <p>Unspool is operated from Massachusetts, United States, and our database, file storage and most of our providers are in the United States (see the table in <See id="sharing" />). When you use the Service from outside the United States, the information you provide, and the information we collect, is transferred to, stored in and processed in the United States and in other countries where our providers operate. Data-protection laws there may differ from those where you live.</p>
          <p>For transfers of personal information from the European Economic Area, the United Kingdom or Switzerland, we rely on the transfer mechanisms our providers offer, such as the European Commission’s Standard Contractual Clauses (with the UK Addendum or Swiss amendments where they apply) or a provider’s certification under the EU-US Data Privacy Framework and its UK and Swiss extensions, together with the additional safeguards in their data-processing agreements. Where those mechanisms don’t apply, a transfer may be made because it is necessary to provide the Service you have asked for under our contract with you. You can ask us for more information about the safeguards for a particular provider using the details in <See id="contact" />.</p>
        </Section>

        <Section id="cookies">
          <LegalSummary>We use a handful of our own cookies and some storage in your browser, only to run the Service, keep you signed in, protect accounts and remember your settings. We use no advertising cookies and no third-party analytics or tracking scripts.</LegalSummary>
          <p>Cookies are small text files a website stores in your browser. Your browser also offers other storage (localStorage, sessionStorage and IndexedDB) that works in a similar way. This section lists everything Unspool stores on your device. We don’t use advertising cookies, social-media pixels, cross-site trackers or third-party analytics scripts. Links to our social-media pages are plain links: nothing loads from those sites until you click one.</p>
          <LegalH3>Cookies</LegalH3>
          <LegalTable
            head={["Name", "What it’s for", "How long", "Kind"]}
            rows={[
              ["Supabase sign-in cookies (names starting with sb-)", "Keep you signed in and refresh your session securely", "Until you sign out, or your session ends", "Strictly necessary"],
              ["unspool_anon", "A signed, random ID for a signed-out visitor, so you can see the preview reels you made before you create an account; replaced when you sign in or out", "30 days", "Strictly necessary"],
              ["unspool_vid", "A random visitor ID for the visit log, used for security, abuse prevention and understanding how the product is used, and to keep showing this browser the same version of a page or offer while we test two versions (section " + sec("what-we-collect") + ")", "1 year", "Necessary for security; also used for product analytics and tests"],
              ["unspool_link", "Notes that this browser just asked for a sign-in or confirmation email, so the link in it works straight away here (and asks first anywhere else)", "1 day, or until the link is used", "Strictly necessary (security)"],
              ["unspool_next", "Remembers the page to return to after signing in", "15 minutes", "Strictly necessary"],
              ["unspool_terms", "Set when you press Continue with Apple or Google, next to the notice that continuing means agreeing to our Terms and this policy, so a new account’s agreement can be recorded when you come back", "30 minutes, or until you are back", "Strictly necessary"],
              ["unspool_ref", "Remembers that you arrived through someone’s share link, so it can be credited if you sign up", "30 days", "Functional"],
              ["unspool_owner_view, unspool_owner_unlock, unspool_pk_chal, unspool_owner_device, unspool_exp_preview", "Used only in the operator’s own browser for the admin panel (test views, Face ID unlock, passkey sign-in, marking the operator’s device, and previewing a version of a test); never set for other users", "From 5 minutes to 30 days", "Strictly necessary (operator only)"],
            ]}
          />
          <LegalH3>Storage in your browser</LegalH3>
          <LegalTable
            head={["Name", "Where", "What it’s for"]}
            rows={[
              ["unspool:prefs, unspool:saved", "localStorage", "Your player settings (sound, speed and similar) and reels you saved"],
              ["unspool:game-best, unspool_game_daily, unspool_game_settings", "localStorage", "Your best score, daily challenge progress and settings in the mini-game"],
              ["unspool_refresh, unspool_streak", "localStorage", "Your daily-refresh answer and study streak, so they show correctly"],
              ["unspool:welcome, unspool:tour-seen, unspool:a2hs-tip, unspool_notify_ask, unspool_push_card_dismissed, unspool:notify-dismissed", "localStorage", "Which tips, prompts and welcome tour you’ve already seen or dismissed"],
              ["unspool_watched_once", "localStorage", "Which reels you’ve already watched to the end in this browser (on the free plan, each reel plays once)"],
              ["unspool:preview-used:… (one per document)", "localStorage", "That the signed-out preview of a document has been played in this browser, so reloading the page doesn’t play more of it; removed when you sign in"],
              ["unspool:draft:… (for example the email you typed or a topic)", "sessionStorage (this tab only)", "Keeps what you were typing if the page reloads; cleared when you sign out or delete your account"],
              ["unspool_visit", "sessionStorage (this tab only)", "The ID of the current visit for the visit log; reset when you sign out"],
              ["unspool_exp", "sessionStorage (this tab only)", "Which version of a page or offer this browser was given while we test two versions, and the price it shows, so the page doesn’t change while it loads (section " + sec("what-we-collect") + ")"],
              ["unspool:launch, unspool:pending-code, unspool:reel-resume, unspool:share-nudge, unspool:chunk-reload, unspool_checkout_out, unspool_owner_box_hidden", "sessionStorage (this tab only)", "Short-lived state: the loading screen, the sign-in code step, where you were in a reel, whether a prompt was shown, recovering after a site update, that you just left for a checkout page (so the right message shows when you come back), and an operator-only setting"],
              ["unspool_owner_terminal, unspool_terminal_range", "localStorage", "Operator-only settings for the admin panel’s views; never set for other users"],
              ["Database “unspool”, store “pending-upload”", "IndexedDB", "A file you picked while signing in, or an upload in progress (with its one-time upload link), so it isn’t lost if the page reloads or the phone closes the tab; removed when used, when it expires, and when you sign out"],
            ]}
          />
          <LegalH3>Your choices</LegalH3>
          <p>You can block or delete cookies and site data in your browser’s settings. If you block the strictly necessary ones, you won’t be able to sign in or use parts of the Service. Because we don’t use cookies for advertising or cross-site tracking, there is nothing to opt out of in that respect; see also <See id="do-not-sell" />. Where the law requires consent for non-essential storage, the storage we use is limited to what you need for the features you choose to use, and you can clear it at any time.</p>
        </Section>

        <Section id="emails">
          <LegalSummary>We email you about your account and your reels. Product updates only go to you if you ticked the box, and every update has a one-click unsubscribe link. Push notifications only come if you turn them on.</LegalSummary>
          <LegalH3>Account emails</LegalH3>
          <p>Our sign-in provider sends sign-up codes and links, password-reset emails and email-change confirmations. These are needed to run your account and you can’t opt out of them while you have an account.</p>
          <LegalH3>Service emails</LegalH3>
          <p>We may email you when the first reel of a document is ready, and about important matters such as changes to our Terms or this policy, security issues, or problems with your account or payment. If you start a free trial, we email you to confirm it and send a reminder a few hours before it ends; to schedule that reminder, our email provider holds the message (your address, the trial’s end time and price) until it is sent, and we keep its ID so we can cancel it if you cancel the trial. After you pay for a plan, a plan upgrade or a top-up, we send one thank-you email saying what you now have (renewals don’t get one), and keep a record that it was sent so it goes out only once. Payment receipts and billing emails come from Stripe.</p>
          <LegalH3>Product updates and announcements</LegalH3>
          <p>At sign-up you can tick a box to receive occasional product updates. It is unticked unless you tick it. Every update and announcement we send includes a link that unsubscribes you in one click, and mail apps that support it show an unsubscribe button too. Once you unsubscribe, we keep your address on a do-not-email list so we don’t email you updates again. Announcements go only to confirmed email addresses.</p>
          <LegalH3>Push notifications</LegalH3>
          <p>If you turn on notifications in your browser or on your phone, we store a push subscription for that device and use it to tell you, for example, that your reels are ready, that your free reel is available, or that today’s refresh question is waiting. A notification can include a document’s title. You can turn notifications off in the app or in your browser or phone settings at any time; signing out turns them off for that device.</p>
          <LegalH3>Emails you send us</LegalH3>
          <p>When you email us, we receive your address and your message (and anything you attach) and use them to answer you and keep a record of the conversation.</p>
        </Section>

        <Section id="retention">
          <LegalSummary>We keep your documents and reels until you delete them or your account. Records needed for security, abuse prevention, billing and legal reasons are kept for the periods below, then deleted or anonymized.</LegalSummary>
          <p>We keep personal information only for as long as we need it for the purposes in this policy, then delete it or remove what identifies you. The periods below are our standard schedule. We may keep information longer where the law requires it, to resolve a dispute, to enforce our Terms, or where it’s part of an investigation of fraud or abuse, and only for as long as that need lasts.</p>
          <LegalTable
            head={["Information", "How long we keep it"]}
            rows={[
              ["Your account (email, sign-in details, profile, plan)", "Until you delete your account"],
              ["Documents, extracted text, reels, voiceovers, images, videos and edit history", "Until you delete the document or your account"],
              [`Signed-out preview documents (not attached to an account)`, `${ANON_DAYS} days, then deleted with their files`],
              ["Share Links", "Until you revoke them, delete the reel’s document or delete your account"],
              ["Teams memberships and training progress", "Until you leave, are removed, the Team or document is deleted, or you delete your account"],
              ["Usage log (records used to enforce upload limits)", "3 days; records of an account’s uploads are kept for the life of the account (with the network and document details removed after 3 days) so the free-document limit works; after account deletion they are unlinked from you and cleared within 3 days"],
              ["Rate-limit records (hashed network address or account ID and time)", "2 days"],
              [`Content-rule strikes`, `${STRIKE_DAYS + 1} days`],
              ["Visit log (IP address, country, user-agent, referrer origin, pages and actions)", "90 days; your email, account ID, IP address, visitor ID and referrer are removed from it when you delete your account"],
              ["Push subscriptions", "Until you turn notifications off, sign out on that device, the subscription stops working, or you delete your account"],
              ["Records of your agreement to our Terms", "Until you delete your account"],
              ["Test records (which version a browser or account was given; checkout, trial and payment events for paywall and price tests)", "No fixed period yet: kept for the test results. When you delete your account they are unlinked from it; the browser’s random visitor ID stays with them"],
              ["Unsubscribe list", "Kept so we don’t email you updates again"],
              ["Billing records in our database (plan, status, purchases, credit ledger, checkout steps)", "Your plan and its status: until you delete your account. Purchase records (amount, currency, date and Stripe’s reference for the payment) are kept for accounting and tax, without your account ID. Records of checkout steps lose your account ID when you delete your account. Credit-ledger entries stay under the deleted account’s ID, which then matches no account. Stripe keeps its own records of you as a customer (your email and any payment method you saved) and of your payments, under its own policy and for the periods the law requires of it"],
              ["Trial records (card fingerprint, account and subscription that used a trial)", "The fingerprint is kept so one card can’t start a new free trial on another account; when you delete your account it is unlinked from your account and its subscription. The record of which subscription was your account’s trial stays under the deleted account’s ID, so a trial email still scheduled can be called off"],
              ["Signed links to audio and video", "Expire after about an hour in the app, and about 20 minutes on public share pages"],
              ["Server logs at our hosting provider", "A short period set by the provider"],
              ["Admin action records", "Kept as a security record of what was changed and when"],
              ["Demo requests and support emails", "As long as needed to respond and follow up, then a reasonable period in case of further questions"],
              ["Backups kept by our database provider", "Overwritten on the provider’s rolling schedule; deleted data disappears from them when they roll over"],
            ]}
          />
        </Section>

        <Section id="deletion">
          <LegalSummary>You can delete any document, and your whole account, yourself in the app at any time. Deletion takes effect straight away for everything we control.</LegalSummary>
          <LegalH3>Deleting a document</LegalH3>
          <p>Deleting a document removes its file, its extracted text, all of its reels, voiceovers, images and videos (including any downloaded video file we stored), its Share Links (which stop working) and its place on any Team’s training list. Credits spent on it aren’t returned.</p>
          <LegalH3>Deleting your account</LegalH3>
          <p>Open Manage account, choose Delete account and confirm. For your protection we ask you to have signed in within the last day, and to type DELETE. Deleting your account doesn’t cancel a subscription or trial that would still renew: cancel it first in the billing portal (Manage subscription), and until you do, the app won’t let you delete the account (see the <Link href="/terms#auto-renewal">Terms</Link>). When you confirm, we:</p>
          <ul>
            <li>close any checkout page you left open, so it can’t be paid, and end straight away a subscription you already canceled whose paid time hasn’t run out (unused time and credits are not refunded);</li>
            <li>delete all your documents as described above, with all their files;</li>
            <li>delete your account, profile, Teams memberships and progress, push subscriptions and records of your agreement to our Terms;</li>
            <li>remove your email address, account ID, IP address, visitor ID and referrer from the visit log;</li>
            <li>unlink your usage records from you (they are cleared within 3 days); and</li>
            <li>sign you out on that device and clear your drafts, parked files and notifications there.</li>
          </ul>
          <p>Some information isn’t deleted, for the reasons given: your card’s fingerprint, unlinked from you, to stop repeat free trials; purchase records, without your account ID, for accounting and tax; credit-ledger entries and the record of which subscription was your trial, under the deleted account’s ID (<See id="retention" />); payment records Stripe must keep by law, and Stripe’s own customer record; the unsubscribe list; admin and security records; and anything we must keep for a legal reason or an ongoing dispute or investigation. Deleted data leaves our provider’s backups when they roll over. Copies of reels that other people already downloaded, recorded or forwarded are outside our control.</p>
          <LegalH3>If you can’t sign in</LegalH3>
          <p>Email <Mail to={CONTACT} /> from the address on your account and we will verify the request and delete the account for you. When we delete it, we cancel any subscription or trial it still has, without a refund.</p>
        </Section>

        <Section id="security">
          <LegalSummary>We protect your information with encryption in transit, locked-down databases and storage, short-lived links, rate limits and careful access controls. No system is perfectly secure, so we can’t promise that it can never be accessed without permission.</LegalSummary>
          <p>The measures we use include:</p>
          <ul>
            <li><strong>Encryption in transit.</strong> All connections to Unspool use HTTPS, and browsers are told to use only HTTPS for our site and its subdomains.</li>
            <li><strong>Encryption at rest.</strong> Our database and file storage provider encrypts stored data.</li>
            <li><strong>Locked-down data.</strong> Database tables and storage buckets are not accessible from browsers at all; every access goes through our server, which checks who you are and what you may see. Files are kept in private storage and shown through links that expire after about an hour (about 20 minutes on public pages).</li>
            <li><strong>Passwords and payments.</strong> Passwords are handled by our sign-in provider and stored only as secure hashes. We never see or store your full card number: card details are entered on Stripe’s pages.</li>
            <li><strong>Session protection.</strong> Sign-in cookies only travel over HTTPS and are left off requests that other sites make in the background. They are not HTTP-only, because the sign-in code on our pages reads them, so a content security policy limits where our pages can load code from. Cross-site requests to our API are refused, the site can’t be framed by other sites, and email sign-in links only work silently in the browser that asked for them.</li>
            <li><strong>Abuse controls.</strong> Rate limits on uploads, retries, edits, checkout, team joins, share pages, link previews and other endpoints (our sign-in provider limits sign-in attempts); checks that uploaded files are what they claim to be before they are opened; limits on file size, pages and processing time; and content checks.</li>
            <li><strong>Operator access.</strong> The admin panel is limited to the operator’s account; actions that change accounts or the site need a fresh confirmation and are logged.</li>
            <li><strong>Secrets.</strong> API keys and service credentials are kept on the server, never sent to browsers, and never stored in our code repository.</li>
          </ul>
          <p>You also play a part: use a strong, unique password, keep your email account secure, sign out on shared devices, and tell us straight away if you think someone else has accessed your account. Please report security issues to <Mail to={CONTACT} />, with the subject “Security”. We welcome reports made in good faith and won’t take action against researchers who act responsibly, avoid harming users or data, and give us reasonable time to fix the issue before disclosing it.</p>
        </Section>

        <Section id="breaches">
          <LegalSummary>If a security incident affects your personal information, we will act quickly to contain it, and tell you and the authorities when the law requires.</LegalSummary>
          <p>If we learn of a security incident that leads to the accidental or unlawful destruction, loss, alteration, unauthorized disclosure of, or access to, personal information we hold, we will investigate, take steps to contain it and reduce its effects, and fix its cause. Where the law requires, we will notify the relevant supervisory authority (for incidents covered by the GDPR, within 72 hours of becoming aware of it, where feasible) and the people affected, without undue delay, by email or a notice in the app, describing what happened, what information was involved, what we are doing and what you can do to protect yourself. We may delay a notice if a law-enforcement agency asks us to.</p>
        </Section>

        <Section id="others-data">
          <LegalSummary>If a document you upload contains other people’s personal information, you are responsible for having the right to use it. Please don’t upload other people’s sensitive or confidential information without a lawful basis.</LegalSummary>
          <p>Documents can contain information about people other than you: names in a class handout, a colleague in a work document, a patient in a case study. When you upload such a document, you decide what goes in and why, and you are responsible for having a lawful basis to share it with us and to have it turned into reels (for example, it’s published material, the people concerned agreed, or your employer or school authorized it). Under privacy laws, you may be the controller of that information and we process it on your instructions. Please:</p>
          <ul>
            <li>avoid uploading other people’s sensitive information (such as health, financial or identity documents) unless you are entitled to;</li>
            <li>remove or blur details that aren’t needed for studying; and</li>
            <li>check what a reel says before sharing it, because the AI may repeat names or details from the document.</li>
          </ul>
          <p>If you believe a document or reel on Unspool contains your personal information without a lawful basis, contact us at <Mail to={CONTACT} />. If it’s on a public share page, use “Report this reel” there. We will look into it and, where appropriate, remove the material or pass your request to the account holder.</p>
        </Section>

        <Section id="your-rights">
          <LegalSummary>You can see, change and delete most of your information yourself in the app. For anything else, email us.</LegalSummary>
          <p>Whatever the law where you live, you can do the following yourself, at any time and for free:</p>
          <ul>
            <li><strong>See your information.</strong> Your documents, reels, plan, credits and account details are in the Studio, your Library, your Profile and Manage account.</li>
            <li><strong>Correct it.</strong> Change your display name, email address and password in Manage account.</li>
            <li><strong>Delete it.</strong> Delete any document, or your whole account (see <See id="deletion" />).</li>
            <li><strong>Control sharing.</strong> Turn off any Share Link, choose whether it shows the document title, and leave any Team.</li>
            <li><strong>Control messages.</strong> Turn notifications off, and unsubscribe from product updates with the link in any update email.</li>
            <li><strong>Manage billing.</strong> Cancel your subscription and see invoices and payment methods through Manage billing.</li>
            <li><strong>Clear your device.</strong> Sign out (which clears drafts, parked files and notifications on that device), or clear site data in your browser.</li>
          </ul>
          <p>For anything you can’t do in the app, such as getting a copy of your information or asking about how we process it, see <See id="requests" />. Depending on where you live, you may have further rights, described in <See id="eea-uk" />, <See id="us-privacy" /> and <See id="other-regions" />.</p>
        </Section>

        <Section id="requests">
          <LegalSummary>Email us from the address on your account to make a privacy request. We verify it’s you, answer within the time the law sets (usually a month), and don’t charge or treat you differently for asking.</LegalSummary>
          <LegalH3>How to ask</LegalH3>
          <p>Email <Mail to={CONTACT} /> with the subject “Privacy request”, from the email address on your Unspool account if you have one. Tell us what you’d like (for example a copy of your information, a correction, deletion, or an objection) and, if it helps, which documents or period it concerns.</p>
          <LegalH3>Verifying it’s you</LegalH3>
          <p>To protect your information, we act on a request only when we are reasonably sure it comes from you. Usually a request sent from your account’s email address is enough; we may also ask you to confirm it from inside your account or to give details only you would know. For requests about information we can’t link to an account (for example a signed-out preview or a visit), we will explain what we can find and what we need. We use the information you give us for verification only for that purpose.</p>
          <LegalH3>Authorized agents</LegalH3>
          <p>Where the law allows, someone you authorize can make a request for you. We will ask for written permission signed by you and may ask you to confirm your identity with us directly, unless the agent holds a valid power of attorney.</p>
          <LegalH3>How long it takes</LegalH3>
          <p>We confirm receipt promptly and respond within one month (45 days for requests under US state laws). For complex or numerous requests, we may extend that by up to two further months (or 45 days under US state laws), and we’ll tell you why within the first period.</p>
          <LegalH3>Cost</LegalH3>
          <p>Requests are free. Where a request is manifestly unfounded or excessive, in particular because it repeats, we may charge a reasonable fee or decline it, as the law allows, and we will explain why.</p>
          <LegalH3>If we say no</LegalH3>
          <p>If we can’t do what you ask (for example because we must keep certain records by law, or because it would reveal information about someone else), we will explain why. If you live in a US state that provides one, you can appeal our decision by replying to our response with the subject “Appeal”; we will answer within the period the law sets and tell you how to contact your state Attorney General if you disagree. Everyone can also complain to their data-protection authority (see <See id="contact" />).</p>
          <LegalH3>No discrimination</LegalH3>
          <p>We won’t deny you the Service, charge you a different price or give you a different level of service because you exercised your privacy rights.</p>
        </Section>

        <Section id="eea-uk">
          <LegalSummary>If you are in the European Economic Area, the United Kingdom or Switzerland, the GDPR (or its UK and Swiss equivalents) gives you the rights below. Unspool is the controller of your information.</LegalSummary>
          <p>For information about you that we decide how to use, Unspool is the controller (see <See id="who-we-are" />). Where you upload a document containing other people’s information, you may be the controller of that information and we process it on your behalf (see <See id="others-data" />). The legal bases we rely on are listed in <See id="legal-bases" /> and the table in <See id="processing-table" />. You have the right to:</p>
          <ul>
            <li><strong>access:</strong> get confirmation of whether we process your information, a copy of it, and details of how we use it;</li>
            <li><strong>rectification:</strong> have inaccurate information corrected and incomplete information completed;</li>
            <li><strong>erasure:</strong> have your information deleted in the cases the law sets out (you can delete your account yourself at any time);</li>
            <li><strong>restriction:</strong> ask us to limit how we use your information, for example while we check a correction you asked for;</li>
            <li><strong>portability:</strong> receive information you gave us, which we process by automated means on the basis of contract or consent, in a structured, commonly used, machine-readable format, and have it sent to another provider where technically feasible;</li>
            <li><strong>object:</strong> object to processing we base on legitimate interests, on grounds relating to your situation, and at any time to direct marketing;</li>
            <li><strong>withdraw consent:</strong> where we rely on consent (for example product updates or notifications), withdraw it at any time without affecting processing before then;</li>
            <li><strong>not be subject to solely automated decisions</strong> with legal or similarly significant effects, as explained in <See id="automated-decisions" />, including the right to have a person review a decision and to contest it; and</li>
            <li><strong>complain</strong> to a supervisory authority, in particular in the country where you live or work or where you think the law was broken. In the UK, that’s the Information Commissioner’s Office (ico.org.uk); in Switzerland, the Federal Data Protection and Information Commissioner; in the EEA, your national data-protection authority (listed at edpb.europa.eu). We’d appreciate the chance to deal with your concerns first, so please contact us.</li>
          </ul>
          <p>Providing your email address is necessary to create an account; without it we can’t provide the account features. Everything else you give us is up to you. Make a request as described in <See id="requests" />.</p>
        </Section>

        <Section id="us-privacy">
          <LegalSummary>If you live in a US state with a consumer privacy law, you have rights to know, access, correct and delete your information, to get a copy, and to opt out of sale, sharing and targeted advertising. We don’t sell or share your information or use it for targeted advertising.</LegalSummary>
          <p>Several US states give their residents privacy rights, including California, Colorado, Connecticut, Delaware, Florida, Indiana, Iowa, Kentucky, Maryland, Minnesota, Montana, Nebraska, New Hampshire, New Jersey, Oregon, Rhode Island, Tennessee, Texas, Utah and Virginia. Whether a particular law applies to us depends on its thresholds, but we offer the following rights to all US residents, subject to the exceptions the laws allow:</p>
          <ul>
            <li><strong>Know and access:</strong> the categories and specific pieces of personal information we hold about you, where it came from, why we use it and who we disclose it to;</li>
            <li><strong>Correct</strong> inaccurate information;</li>
            <li><strong>Delete</strong> information we collected from or about you;</li>
            <li><strong>Portability:</strong> a copy of your information in a portable, usable format;</li>
            <li><strong>Opt out</strong> of the sale of personal information, of sharing it for cross-context behavioral advertising, of targeted advertising and of profiling that produces legal or similarly significant effects. We don’t do any of these (see <See id="do-not-sell" />);</li>
            <li><strong>Limit</strong> the use of sensitive personal information to what’s necessary to provide the Service, which is all we use it for (see <See id="ccpa-notice" />);</li>
            <li><strong>Appeal</strong> a decision about your request (see <See id="requests" />); and</li>
            <li><strong>Not be discriminated against</strong> for using these rights.</li>
          </ul>
          <p><strong>Global Privacy Control.</strong> We treat a Global Privacy Control signal from your browser as a request to opt out of sale and sharing. Because we don’t sell or share personal information, there is nothing further to switch off, and the signal doesn’t change how the Service works for you. We don’t respond to “Do Not Track” signals differently, because we don’t track you across other websites.</p>
          <p><strong>Shine the Light (California).</strong> We don’t disclose personal information to third parties for their own direct-marketing purposes.</p>
          <p><strong>Nevada.</strong> We don’t sell covered information as defined by Nevada law.</p>
          <p>To make a request, see <See id="requests" />.</p>
        </Section>

        <Section id="ccpa-notice">
          <LegalSummary>This is the notice California law requires: the categories of personal information we collect, where they come from, why, who we disclose them to, and how long we keep them.</LegalSummary>
          <p>In the past 12 months we have collected the following categories of personal information, as defined by the California Consumer Privacy Act (as amended by the CPRA), from the sources and for the purposes described in this policy. We disclose each category only to the service providers and contractors listed in <See id="sharing" />, for the business purposes stated, and as described in <See id="disclosures" />. We have not sold or shared (for cross-context behavioral advertising) any personal information, and we have no actual knowledge of selling or sharing the personal information of anyone under 16.</p>
          <LegalTable
            head={["Category", "Examples", "Source", "Business purpose", "Disclosed to", "Kept for"]}
            rows={[
              ["Identifiers", "Name, email address, account ID, IP address, anonymous and visitor IDs", "You; your device; Apple or Google if you sign in with them", "Accounts, providing the Service, security, abuse prevention", "Hosting, database, email and payment providers", "See section " + sec("retention")],
              ["Customer records", "Name, email, billing details", "You; Stripe", "Payments, support, legal obligations", "Stripe; database provider", "See section " + sec("retention")],
              ["Commercial information", "Plan, subscription status, purchases, credits, trial use", "You; Stripe", "Providing paid plans, preventing abuse, accounting", "Stripe; database provider", "See section " + sec("retention")],
              ["Internet or other electronic network activity", "Pages and actions in the visit log, browser user-agent, referrer origin, usage of features", "Your device", "Security, abuse prevention, improving the product", "Hosting and database providers", "90 days"],
              ["Geolocation data (approximate only)", "Country derived from your IP address", "Your device", "Security, abuse prevention, understanding where users are", "Hosting and database providers", "90 days"],
              ["Audio, electronic and visual information", "Photos of pages you upload; the voiceovers, images and videos generated for your reels", "You; generated by the Service", "Providing the Service", "AI, voice, image, hosting and database providers", "Until you delete the document or your account"],
              ["Professional or employment information", "Company and team size in a demo request; Teams membership and role", "You; your Team’s Managers", "Responding to demo requests; running Teams", "Email, alert and database providers", "See section " + sec("retention")],
              ["Education information", "Study material and progress you choose to upload or create (we don’t receive education records from schools)", "You", "Providing the Service", "AI, voice and database providers", "Until you delete it or your account"],
              ["Sensitive personal information", "Account login (email and password); and any sensitive information that happens to be in documents you upload", "You", "Only to provide the Service you asked for and keep it secure; never to infer characteristics about you", "Database and AI providers, as needed", "Until you delete it or your account"],
              ["Inferences", "None: we don’t build profiles to predict your preferences or characteristics", "Not applicable", "Not applicable", "Not applicable", "Not applicable"],
            ]}
          />
          <p>The business and commercial purposes for which we collect and use personal information are described in <See id="how-we-use" />. Under California law, you can exercise the rights described in <See id="us-privacy" /> using the process in <See id="requests" />.</p>
        </Section>

        <Section id="do-not-sell">
          <LegalSummary>We don’t sell your personal information, we don’t share it for cross-context behavioral advertising, and we don’t use it for targeted advertising. That’s true for everyone, not only Californians.</LegalSummary>
          <p>We don’t sell personal information for money or anything else of value, we don’t share it with third parties for cross-context behavioral advertising, we don’t use it for targeted advertising, and we don’t allow any third-party advertising or tracking code on our site that could collect it. We haven’t done so in the past 12 months. If that ever changes, we will update this policy first, give you a clear way to opt out (including by honoring Global Privacy Control), and, where the law requires, ask for your consent first.</p>
          <p>Because there is no sale or sharing to opt out of, we don’t show a “Do Not Sell or Share” link; this section is our notice that none takes place. If you’d like written confirmation for your records, email <Mail to={CONTACT} />.</p>
        </Section>

        <Section id="other-regions">
          <LegalSummary>Wherever you live, you can ask to see, correct or delete your information and ask questions about how we use it. Some countries give you specific extra rights, summarized here.</LegalSummary>
          <LegalH3>Canada</LegalH3>
          <p>Under PIPEDA and provincial privacy laws, you can access the personal information we hold about you, ask us to correct it, withdraw your consent to processing (subject to legal and contractual limits, and with the consequence that we may no longer be able to provide the Service), and complain to us and then to the Office of the Privacy Commissioner of Canada or your provincial commissioner. Your information is processed in the United States, where it may be accessed by courts and authorities under US law.</p>
          <LegalH3>Australia and New Zealand</LegalH3>
          <p>Under the Australian Privacy Act 1988 (and its Australian Privacy Principles) and the New Zealand Privacy Act 2020, you can access and correct your personal information and complain about how we handle it. We will respond within 30 days. If you’re not satisfied, you can contact the Office of the Australian Information Commissioner (oaic.gov.au) or the New Zealand Privacy Commissioner (privacy.org.nz). Your information is disclosed to providers in the United States, as described in <See id="sharing" />.</p>
          <LegalH3>Brazil</LegalH3>
          <p>Under the LGPD, you have the right to confirmation that we process your data, access, correction, anonymization, blocking or deletion of unnecessary or excessive data, portability, information about the entities we share data with, information about the possibility of refusing consent and its consequences, withdrawal of consent, and review of decisions made solely by automated means. You can also petition the National Data Protection Authority (ANPD).</p>
          <LegalH3>Everywhere else</LegalH3>
          <p>We offer the core rights in <See id="your-rights" /> and <See id="requests" /> to everyone, and we will honor any additional rights the law where you live gives you. Contact us and tell us where you live, so we can apply the right rules.</p>
        </Section>

        <Section id="children">
          <LegalSummary>Unspool is for people aged 13 and over (16 in some countries, unless a parent agrees). If we learn that we hold a younger child’s information, we delete it.</LegalSummary>
          <p>The Service is not directed at children under 13, and we don’t knowingly collect personal information from children under 13 (or under the minimum age for consent to online services where they live, which is up to 16 in some EEA countries, unless a parent or guardian has given consent where the law allows). Users under 18 need a parent’s or guardian’s permission to use Unspool and to buy a plan, as our Terms explain.</p>
          <p>If you believe a child under the applicable age has given us personal information, contact us at <Mail to={CONTACT} /> and we will delete it and close the account, as the law requires. Parents and guardians can ask us what information we hold about their child and ask us to delete it.</p>
          <p>Teenagers: please think carefully before sharing a reel publicly or uploading anything personal, and talk to a parent, guardian or teacher if you’re unsure. You can delete your documents and your account at any time.</p>
        </Section>

        <Section id="changes">
          <LegalSummary>We’ll update this policy when our practices change. For important changes, we’ll tell you in advance, by email or in the app, and may ask you to agree again.</LegalSummary>
          <p>We may update this policy from time to time, for example when we add features, change providers or when the law changes. The date at the top shows when it was last updated. If we make a change that materially affects how we handle your personal information, we will tell you before it takes effect, by email to your account address, by a notice in the app, or both, and where needed we will ask you to agree to the updated policy before you carry on. Where the law requires your consent for a change, we will ask for it. We keep previous versions and will provide one on request.</p>
          <p>Changes take effect on the date stated. If you keep using the Service after a change takes effect, the updated policy applies to your information from then on; if you don’t agree with it, you can delete your account at any time.</p>
        </Section>

        <Section id="contact">
          <LegalSummary>Questions, requests or complaints about privacy: email hello@unspool.cc. You can also complain to your data-protection authority.</LegalSummary>
          <p>Unspool is operated from Massachusetts, United States. For anything to do with this policy or your personal information, including requests to exercise your rights, questions about our providers or transfers, security reports and complaints, email <Mail to={CONTACT} />. Please use the subject “Privacy request” for requests, “Security” for security reports, and “Privacy complaint” for complaints, and write from the email address on your account if you have one.</p>
          <p>We will acknowledge your message promptly and answer within the time limits in <See id="requests" />. If you’re not satisfied with our answer, you can complain to your local data-protection authority (see <See id="eea-uk" /> and <See id="other-regions" />) or, in the United States, to your state Attorney General.</p>
          <p>This policy should be read together with our <Link href="/terms">Terms of Service</Link>, which govern your use of Unspool.</p>
        </Section>

      </article>
    </MarketingPage>
  );
}
