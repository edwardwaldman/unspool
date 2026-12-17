import type { Metadata } from "next";
import Link from "next/link";
import { LegalH3, LegalHeader, LegalSection, LegalSummary, LegalTable, LegalToc, type TocItem } from "@/components/legal/legal-doc";
import { MarketingPage } from "@/components/shell/marketing-page";
import { ACCEPTED_EXTENSIONS, LIMITS } from "@/lib/config";
import { FREE_STORAGE, RETENTION_NOTICE_DAYS } from "@/lib/free-retention-letter";
import { JOIN_CODE_LENGTH } from "@/lib/teams";

export const metadata: Metadata = {
  title: "Terms of Service",
  alternates: { canonical: "/terms" },
  description:
    "The rules for using Unspool: accounts, uploads and typed topics, AI-generated reels, content rules, share links, Teams, the free plan, subscriptions, automatic renewal, trials, credits, the no-refund policy, arbitration and your rights.",
};

const EFFECTIVE = "December 10, 2026";
const CONTACT = "hello@unspool.cc";
/** The fixed amount in the liability cap. */
const CAP = "US$100";

const FILE_TYPES = ACCEPTED_EXTENSIONS.map((e) => e.toUpperCase()).join(", ");

const SECTIONS = [
  { id: "summary", title: "Key terms in brief" },
  { id: "acceptance", title: "Accepting these Terms" },
  { id: "definitions", title: "Definitions and how to read these Terms" },
  { id: "eligibility", title: "Who can use Unspool" },
  { id: "accounts", title: "Your account, sign-in and security" },
  { id: "communications", title: "Electronic communications and consent" },
  { id: "service", title: "What Unspool does and how it works" },
  { id: "signed-out", title: "Trying Unspool without an account" },
  { id: "ai-output", title: "AI-generated reels: important disclaimers" },
  { id: "your-content", title: "Your content: ownership, license and responsibility" },
  { id: "content-rules", title: "Content rules and automated checks" },
  { id: "acceptable-use", title: "Prohibited uses" },
  { id: "academic-integrity", title: "Educational use and academic integrity" },
  { id: "sharing", title: "Share links and public reels" },
  { id: "plan-features", title: "Plan features: reel style, editing and downloads" },
  { id: "limits", title: "Usage limits and why they exist" },
  { id: "teams", title: "Unspool for Teams" },
  { id: "free-plan", title: "The free plan and its limits" },
  { id: "paid-plans", title: "Subscriptions: plans, prices and what you get" },
  { id: "auto-renewal", title: "Automatic renewal and how to cancel" },
  { id: "trials", title: "The free trial" },
  { id: "plan-changes", title: "Upgrades, downgrades and switching billing" },
  { id: "credits", title: "Credits and top-ups" },
  { id: "billing", title: "Payments, failed payments and billing errors" },
  { id: "refunds", title: "No refunds" },
  { id: "chargebacks", title: "Chargebacks, reversed payments and disputes" },
  { id: "promotions", title: "Promotions, promo codes, referrals and granted plans" },
  { id: "taxes", title: "Prices, currency and taxes" },
  { id: "examples", title: "Worked examples: billing, credits and the free plan" },
  { id: "intellectual-property", title: "Our intellectual property and your license to use Unspool" },
  { id: "feedback", title: "Feedback" },
  { id: "copyright", title: "Copyright complaints, counter-notices and repeat infringers" },
  { id: "third-parties", title: "Third-party services" },
  { id: "beta", title: "New, beta and experimental features" },
  { id: "availability", title: "Availability, changes and discontinuation" },
  { id: "security", title: "Security and reporting vulnerabilities" },
  { id: "legal-requests", title: "Legal requests and law enforcement" },
  { id: "termination", title: "Suspension and termination by us" },
  { id: "leaving", title: "Leaving Unspool: deleting content and your account" },
  { id: "disclaimers", title: "Disclaimers of warranties" },
  { id: "liability", title: "Limitation of liability" },
  { id: "indemnity", title: "Indemnity" },
  { id: "disputes", title: "Resolving disputes informally first" },
  { id: "arbitration", title: "Binding individual arbitration and class action waiver" },
  { id: "governing-law", title: "Governing law, venue and time limits" },
  { id: "consumers", title: "Consumers in the EU, the UK and elsewhere" },
  { id: "export", title: "Export controls and sanctions" },
  { id: "general", title: "General terms" },
  { id: "changes", title: "Changes to these Terms" },
  { id: "contact", title: "Contact" },
] as const satisfies readonly TocItem[];

type SectionId = (typeof SECTIONS)[number]["id"];

/** A section's number, so cross-references stay right when sections move. */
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

export default function TermsPage() {
  return (
    <MarketingPage>
      <article className="prose-unspool legal-dense max-w-[760px] pt-14">
        <LegalHeader
          title="Terms of Service"
          effective={EFFECTIVE}
          intro={
            <>
              <p className="mt-6">
                These Terms of Service (the “Terms”) are a legally binding agreement between you and Unspool (“Unspool”, “we”, “us”, “our”), a business operated from Massachusetts, United States, that governs your access to and use of the website and app at unspool.cc and every page, feature, reel, share link, team, email, notification and service we make available through it (together, the “Service”). We have tried to write them in plain English that a student can follow, but they are still a contract: please read them in full, because they cover what you can expect from us, what we expect from you, how payments, subscriptions, automatic renewal and credits work, that payments are final (<See id="refunds" />), the limits on our liability (<See id="liability" />), and how disputes are handled (<See id="disputes" />, <See id="arbitration" /> and <See id="governing-law" />).
              </p>
              <p>
                <strong>Arbitration notice.</strong> If you live in the United States, these Terms contain a binding individual arbitration agreement and a waiver of class actions and jury trials in <See id="arbitration" />. Unless you opt out within 30 days, as explained there, most disputes between you and us will be decided by an arbitrator on an individual basis, not by a judge or jury and not as part of a class. If you live in the European Union, the United Kingdom or another place where the law does not allow such an agreement to bind consumers, it does not apply to you, and <See id="consumers" /> explains the rights you keep.
              </p>
              <p>
                How we collect, use and share personal information is explained in our <Link href="/privacy">Privacy Policy</Link>, which forms part of these Terms. Anything shown to you at checkout (such as the price, the billing interval, any trial and any promotion) also forms part of these Terms for that purchase.
              </p>
            </>
          }
        />

        <LegalToc items={[...SECTIONS]} />

        <Section id="summary">
          <p>This summary is here to help you find the parts that matter most. It is not a substitute for the full Terms, and if anything in it seems to differ from the sections it points to, those sections apply.</p>
          <ul>
            <li><strong>Who can use Unspool.</strong> You must be at least 13 (or older where your local law sets a higher age), and if you are under 18 you need a parent’s or guardian’s permission (<See id="eligibility" />).</li>
            <li><strong>Reels are written by AI and can be wrong.</strong> Unspool is a study aid for educational and informational use. It does not give professional, medical, legal, financial or safety advice, and it does not guarantee grades or exam results. Check anything important against the original (<See id="ai-output" />).</li>
            <li><strong>Your content stays yours.</strong> You give us a limited license to process it so we can make and show your reels. We do not use your content to train AI models, we do not sell it, and we do not make it public unless you create a Share Link (<See id="your-content" />).</li>
            <li><strong>You are responsible for what you upload and share.</strong> Only upload material you own or are allowed to use, follow the content rules, and remember that anyone with a Share Link can watch that reel (<See id="content-rules" />, <See id="acceptable-use" />, <See id="sharing" />).</li>
            <li><strong>Subscriptions renew automatically</strong> every week or every year, at the price shown when you subscribed, until you cancel. You can cancel at any time from your profile, and canceling takes effect at the end of the period you have already paid for (<See id="auto-renewal" />).</li>
            <li><strong>No refunds.</strong> All payments are final. We do not give refunds, partial refunds or credits for any reason, except where the law requires or to correct our own billing error (<See id="refunds" />).</li>
            <li><strong>Reversed payments end what they paid for.</strong> If a payment is refunded or disputed, the subscription it paid for ends straight away and the top-up credits it bought are taken back (<See id="chargebacks" />).</li>
            <li><strong>We can suspend or close accounts</strong> that break these Terms, and credits, top-ups and plan time are forfeited when we close an account for a breach (<See id="termination" />).</li>
            <li><strong>Our liability is limited</strong> to the greater of what you paid us in the previous 12 months and {CAP}, and the Service is provided “as is” (<See id="disclaimers" />, <See id="liability" />).</li>
            <li><strong>Disputes.</strong> Talk to us first. If that doesn’t work, US users resolve disputes through individual arbitration unless they opt out, with exceptions for small-claims court and intellectual property, and consumers elsewhere keep their local rights (<See id="disputes" />, <See id="arbitration" />, <See id="consumers" />).</li>
          </ul>
        </Section>

        <Section id="acceptance">
          <LegalSummary>Using Unspool in any way, with or without an account, means you agree to these Terms and the Privacy Policy. If you use it for an organization, the organization agrees too.</LegalSummary>
          <p>By creating an account, signing in, uploading a document, typing a topic or pasting text to study, watching a reel, opening or creating a Share Link, joining or running a team, buying anything, or otherwise accessing or using the Service, you confirm that you have read, understood and agree to be bound by these Terms and the Privacy Policy. If you do not agree, you must not use the Service.</p>
          <p>When you create an account, the sign-up screen tells you that continuing means you agree to these Terms and the Privacy Policy, with links to both. When you sign up with your email address, we record the date and time at which you did so. The same agreement applies if you sign up with Apple, Google or any other sign-in method we offer. If you use the Service before creating an account (for example, by trying a preview document or watching a shared reel), these Terms apply to that use too.</p>
          <p>If you use Unspool on behalf of a company, school, university, employer or other organization (for example, as a Manager in Unspool for Teams), you confirm that you have authority to accept these Terms on its behalf, and “you” includes that organization as well as you personally. If you do not have that authority, you must not accept these Terms or use the Service on the organization’s behalf. An organization that has signed a separate written agreement with us for Unspool for Teams is also bound by that agreement, which applies instead of these Terms where the two conflict.</p>
          <p>Some parts of the Service may be subject to additional terms that we show you when you use them (for example, the terms of a particular promotion or a beta feature). Those additional terms form part of these Terms. If they conflict with these Terms, the additional terms apply to that part of the Service only.</p>
          <p>These Terms take effect for you on the earlier of the date you first accept them and the date you first use the Service, and they continue to apply for as long as you use the Service or have an account, and afterwards to the extent described in <See id="general" /> under “Survival”.</p>
        </Section>

        <Section id="definitions">
          <LegalSummary>This section explains the words we use, such as Document, Reel, Credit, Allowance, Share Link and Team, and how to read the rest. Headings and summaries like this one don’t change what the Terms say.</LegalSummary>
          <p>In these Terms, the following words have these meanings:</p>
          <ul>
            <li><strong>“Account”</strong> means the account you create to use the Service, identified by your email address or by the third-party sign-in (such as Google) you used.</li>
            <li><strong>“Document”</strong> means anything you give us to turn into reels: a file you upload, a topic or question you type, or text you paste, together with the text we extract or the notes we research from it.</li>
            <li><strong>“Topic”</strong> means a short typed subject or question (rather than a file or a long paste), from which the Service researches study notes on the web before making reels.</li>
            <li><strong>“Reel”</strong> means a short vertical explainer generated from a Document, including its title, hook, script, quiz, captions, voiceover audio, animations, illustrations and any rendered or downloadable video file. The set of reels made from one Document is sometimes called a “spool” in the app.</li>
            <li><strong>“Your Content”</strong> means your Documents, the Reels and other output generated for you from them, and any instructions or settings you give us (such as an edit request, a reel style, a team name or a display name).</li>
            <li><strong>“Output”</strong> means anything the Service generates for you, including Reels, scripts, quizzes, research notes, titles, illustrations and voiceovers.</li>
            <li><strong>“Plan”</strong> means the Free plan or a paid plan (Plus, Pro or Ultra). <strong>“Subscription”</strong> means a paid plan billed weekly or yearly. <strong>“Billing Period”</strong> means the week or year a Subscription payment covers. <strong>“Trial”</strong> means the free trial described in <See id="trials" />.</li>
            <li><strong>“Credit”</strong> means a unit of the Service that makes one Reel or pays for one edit of a Reel. Credits have no cash value. <strong>“Allowance”</strong> means the Credits a Subscription includes for each week. <strong>“Top-up”</strong> means a one-time purchase of Credits.</li>
            <li><strong>“Free Reel”</strong> means a Reel made on the free plan without spending a Credit, under the daily rules in <See id="free-plan" />.</li>
            <li><strong>“Share Link”</strong> means a public web address you create that lets anyone who has it watch a particular Reel (<See id="sharing" />).</li>
            <li><strong>“Team”</strong>, <strong>“Manager”</strong> and <strong>“Member”</strong> have the meanings in <See id="teams" />.</li>
            <li><strong>“AI Providers”</strong> means the third-party companies whose artificial-intelligence models and services we use to check content, read Documents, research Topics, write scripts, produce voiceovers and create illustrations, as listed in the Privacy Policy.</li>
            <li><strong>“Consumer”</strong> means an individual acting for purposes that are wholly or mainly outside their trade, business, craft or profession.</li>
            <li><strong>“Law”</strong> means any law, regulation, rule, court order or other binding requirement of a government or regulator that applies to you, to us or to the Service.</li>
          </ul>
          <LegalH3>How to read these Terms</LegalH3>
          <ul>
            <li><strong>Headings are not binding.</strong> Section titles, headings, the summary in <See id="summary" /> and any explanatory notes are for convenience only. They do not affect the meaning or interpretation of these Terms.</li>
            <li><strong>Examples do not limit.</strong> Words such as “including”, “for example” and “such as” introduce examples and do not limit the general words before them.</li>
            <li><strong>Singular and plural.</strong> The singular includes the plural and the other way round, and “or” is not exclusive unless the context requires it.</li>
            <li><strong>Writing.</strong> “Written” and “in writing” include email and notices shown in the app.</li>
            <li><strong>Days and times.</strong> “Days” means calendar days. Where a limit is described as “a day” or “in any 24 hours”, it works as explained in the section that describes it; some limits reset at a fixed time and others run over a rolling 24-hour period.</li>
            <li><strong>Discretion.</strong> Where these Terms say we may do something “at our discretion” or “at our sole discretion”, we will still exercise that discretion in good faith and in line with any Law that limits it.</li>
            <li><strong>Numbers and limits.</strong> Prices, limits and allowances described in these Terms are the ones in effect on the date at the top. They can change as described in <See id="availability" /> and <See id="changes" />, and the current ones are shown in the app and on our <Link href="/pricing">pricing page</Link>.</li>
          </ul>
        </Section>

        <Section id="eligibility">
          <LegalSummary>You must be 13 or older (older where your local law says so), and under-18s need a parent’s or guardian’s permission. Banned or sanctioned users can’t use Unspool.</LegalSummary>
          <LegalH3>Minimum age</LegalH3>
          <p>You must be at least 13 years old to use Unspool. If you live in a country or state that sets a higher minimum age for using an online service like this one, or for agreeing to the processing of your personal information without a parent’s consent (for example, up to 16 in some countries of the European Economic Area), you must be at least that age, or have your parent’s or legal guardian’s consent where the law allows consent to be given.</p>
          <LegalH3>Users under 18</LegalH3>
          <p>If you are under 18, or under the age of majority where you live, you may only use Unspool with the permission of a parent or legal guardian who has read and agreed to these Terms. Only a parent or guardian may make purchases on your behalf or authorize a payment method. A parent or guardian who allows a minor to use the Service agrees to these Terms on the minor’s behalf and on their own behalf, is responsible for the minor’s use of the Service (including what the minor uploads and shares), and is responsible for any charges made on the account.</p>
          <LegalH3>Children under 13</LegalH3>
          <p>Unspool is not directed at children under 13, and we do not knowingly allow them to create accounts. If we learn that an account belongs to a child under 13 (or under the applicable minimum age), we will close it and delete its information as described in the Privacy Policy. A parent or guardian who believes their child has an account can contact us at <Mail to={CONTACT} />.</p>
          <LegalH3>Other eligibility rules</LegalH3>
          <p>You may not use the Service if you are barred from doing so under the Law that applies to you, if you are subject to the sanctions or restrictions described in <See id="export" />, or if we have previously suspended or terminated your account or access for breaking these Terms (unless we have agreed in writing that you may return). You may not create a new account to get around a suspension or termination. By using the Service, you confirm that you meet these requirements, and you agree to tell us if you stop meeting them.</p>
        </Section>

        <Section id="accounts">
          <LegalSummary>Keep your login details secret and up to date, use one account per person, and tell us if something looks wrong. You are responsible for everything done with your account.</LegalSummary>
          <LegalH3>Creating an account</LegalH3>
          <p>You need a free account to keep and manage your documents and reels, to make more than a few preview documents, and to buy anything. You can sign up with an email address and a password, which we confirm with a six-digit code we email to you, or, where offered, with your Apple or Google account. You can then sign in with your email address and password, or with Apple or Google if that is how you signed up. Accounts are provided through our authentication provider (listed in our Privacy Policy).</p>
          <LegalH3>Accurate information</LegalH3>
          <p>Give us accurate information, including an email address that you own and can receive mail at, and keep it up to date. We use it to confirm your account, reset your password, send receipts and notices, and contact you about the Service. You can change your email address and password from Manage account; a change of email address is confirmed through a link sent by email. If we can’t reach you because your email address is wrong or no longer works, notices we send to it still count as given. If you add a display name, it must not impersonate anyone or break the content rules, and it may be shown to Managers of any team you join (<See id="teams" />).</p>
          <LegalH3>Passwords and sign-in links</LegalH3>
          <ul>
            <li>Choose a password of at least 8 characters that you don’t use anywhere else, and keep it secret. Don’t share your password or any sign-in code with anyone, including anyone claiming to be from Unspool: we will never ask you for them.</li>
            <li>Password resets and email changes work through links we email to you. If a sign-in, password-reset or email-change link is opened in a browser that did not ask for it (for example, on another device or in an in-app browser), we show a confirmation page asking you to continue, so that a link cannot sign someone into an account without them knowing. Only continue if you asked for the link just now.</li>
            <li>If you sign in with Apple or Google, the security of that sign-in also depends on your Apple or Google account. Keep it secure.</li>
          </ul>
          <LegalH3>You are responsible for your account</LegalH3>
          <p>You are responsible for all activity that happens under your account, including uploads, share links, team activity and purchases, whether or not you authorized it, unless it happened because of our failure to use reasonable care to protect the Service. Keep your devices secure, sign out of shared or public computers, and don’t leave a signed-in session where others can use it.</p>
          <LegalH3>One person, one account</LegalH3>
          <ul>
            <li>Accounts are personal and for one individual. You must not share your login with anyone, let others use your account, or sell, rent, lend, transfer or give away your account, its credits or its plan.</li>
            <li>You must not create or use more than one account to get extra free documents, extra Free Reels, extra uploads, a second free trial, extra team-join attempts or any other benefit, or otherwise to get around a limit, a suspension or these Terms. We may link, limit, suspend or close accounts that we reasonably believe belong to the same person and are being used this way.</li>
          </ul>
          <LegalH3>If something goes wrong</LegalH3>
          <p>Tell us straight away at <Mail to={CONTACT} /> if you think someone else has accessed your account, your password has been compromised, or there has been any unauthorized use of your account or payment method. Change your password from Manage account as soon as you can. We may ask you to verify your identity before we make changes to an account.</p>
          <LegalH3>Signing out and shared devices</LegalH3>
          <p>When you sign out using the app, we remove that device’s push-notification subscription for your account, clear files waiting in the browser to be uploaded and text drafts saved in that tab, end the session, and give the browser a fresh anonymous identity so the next person using it does not see your previews. Some information stays on the device until you clear it yourself, such as your player settings and saved reels; the Privacy Policy lists what is stored there.</p>
          <LegalH3>Deleting your account</LegalH3>
          <p>For your safety, deleting an account requires you to confirm by typing DELETE, and to have signed in within roughly the last day; if your last sign-in was longer ago, you will be asked to sign out and back in first. What deletion does is explained in <See id="leaving" />.</p>
          <LegalH3>Our rights over accounts</LegalH3>
          <p>We may refuse a sign-up, a display name, an email address or a sign-in method, require you to verify your email address again, or require you to sign in again, where we reasonably think it is needed to protect the Service, you or other people. Accounts and anything in them are not your property, and they cannot be inherited or transferred except as the Law requires.</p>
        </Section>

        <Section id="communications">
          <LegalSummary>We send account emails, receipts and notices electronically, and they count as being in writing. Product update emails and push notifications are optional.</LegalSummary>
          <LegalH3>Consent to electronic communications</LegalH3>
          <p>By creating an account or buying anything, you agree to receive communications from us electronically, including by email, through notices in the app and, if you turn them on, through push notifications. You agree that all agreements, notices, disclosures, receipts and other communications we provide electronically satisfy any legal requirement that they be in writing, and that clicking a button such as “Create account”, “Subscribe”, “Start free trial” or “Continue” is your electronic signature and has the same effect as a handwritten signature. To receive our communications you need a device with an up-to-date web browser and access to the email address on your account. You can withdraw this consent only by deleting your account, because we cannot provide the Service without it.</p>
          <LegalH3>Service messages you can’t switch off</LegalH3>
          <p>While you have an account, we and our providers may send you sign-up codes, password-reset and email-change links, receipts and invoices (sent by Stripe), notices about your account, your subscription or a payment problem, notices of changes to these Terms or the Privacy Policy, security alerts and other messages about the Service. These are part of the Service and you can’t opt out of them while you have an account.</p>
          <LegalH3>Messages about your reels</LegalH3>
          <p>When the first reel of one of your documents is ready, we may send you an email and, if you turned notifications on, a push notification with a link to it. Push notifications are optional: you choose whether to allow them in your browser, and you can turn them off in the app, by signing out, or in your browser or device settings. If notifications are on, we may also send reminders, such as that a queued upload’s turn has come or that a daily study question is waiting, generally no more than one such reminder a day. Push notifications can show the title of a document on your lock screen, so think about who can see your device before you turn them on.</p>
          <LegalH3>Product updates and announcements</LegalH3>
          <p>Product update and marketing emails are optional. We only send them if you opted in (for example, by ticking the optional box when you signed up), and you can stop them at any time by using the unsubscribe link in the email or your email app’s one-click unsubscribe option, or by contacting us. We may occasionally send an announcement to all account holders about something important, such as a significant change to the Service, our prices or these Terms; those emails also carry an unsubscribe link. Unsubscribing does not stop the service messages described above.</p>
          <LegalH3>No text messages or calls</LegalH3>
          <p>We do not send text messages to users and do not make marketing calls. Anyone who texts or calls you claiming to be Unspool and asking for a code, password or payment is not us.</p>
        </Section>

        <Section id="service">
          <LegalSummary>You give us a file, a typed topic or pasted text; we check it, read it up to your plan’s limits, and AI turns it into short reels with a voiceover and a quiz. It usually takes minutes and can sometimes fail.</LegalSummary>
          <p>Unspool turns study material into a series of short, vertical explainer “reels”, similar in format to short social videos, with a voiceover, captions, visuals and usually a short quiz at the end, so that you can absorb the material more easily. This section describes how the Service works today. It is a description, not a promise that the Service will always work this way; we may change it as described in <See id="availability" />.</p>
          <LegalH3>What you can give us</LegalH3>
          <ul>
            <li><strong>Files.</strong> We accept the file types shown in the uploader (currently {FILE_TYPES}), up to the maximum file size it shows. We check that a file really is the type its name says before reading it, and we refuse files that look damaged, disguised or designed to overload our systems.</li>
            <li><strong>Typed topics.</strong> You can type a topic or question instead of uploading a file (for example, the name of a chapter, a concept and your class). For a short topic, an AI model searches the web and writes study notes, and the reels are made from those notes. Research notes are not checked by a person, the reels made from them do not list sources, and web sources can be wrong or out of date (<See id="ai-output" />).</li>
            <li><strong>Pasted text.</strong> You can paste text up to a maximum length. A long paste is treated as a document and used as it is, without web research; a shorter one is treated as a topic.</li>
          </ul>
          <LegalH3>How much of a document we use</LegalH3>
          <p>Long documents are cut down to fit our processing limits, which depend on your plan when the document is processed. We read at most the number of PDF pages or slides, and at most the number of words, that your plan allows; each plan’s limits are shown on our <Link href="/pricing">Pricing page</Link> and in the app. Anything beyond those limits is not covered by your reels, and we tell you when a document was shortened.</p>
          <ul>
            <li><strong>Scanned documents and photos.</strong> For photos and for PDFs that look scanned (with little or no text layer), we send the file to an AI model that reads the text from the images. Scanned PDFs are only read this way when the whole file is within your plan’s page limit and our size limits for scans. Very large photos are resized first. If we can’t read enough text, the document fails with an explanation.</li>
            <li><strong>Unreadable files.</strong> If a file can’t be read at all (for example, it is too blurry, password-protected, empty or damaged), nothing is made from it. In that case we normally give back the upload it used, once per document and up to a limited number of times a day, so that one bad photo doesn’t use up your allowance.</li>
          </ul>
          <LegalH3>How reels are made</LegalH3>
          <ul>
            <li>Before anything else, what you upload, type or paste is checked against our content rules (<See id="content-rules" />).</li>
            <li>An AI model plans the reels, as many as the document’s distinct key ideas call for, and writes a script and usually a quiz question for each one. The number of reels is decided automatically and may differ for similar documents.</li>
            <li>An AI model also classifies the kind of document (for example, study or work material) and whether it looks sensitive (such as a contract or a medical document), so that the scripts stick closely to its wording and its title is handled more carefully.</li>
            <li>Each script is turned into a voiceover with a text-to-speech service and, where available, combined with AI-generated illustrations, captions and background music into a video. Otherwise the reel plays with animated scenes and diagrams drawn on your device. If no generated voiceover is available, the player can read the script aloud using your device’s built-in voice, and we may add the voiceover later once the voice service works again.</li>
            <li>Reels are made only once they are paid for, with Credits or as Free Reels (<See id="free-plan" />, <See id="credits" />). Reels that are not yet paid for stay locked; you can see the title and hook of every reel, including locked ones.</li>
          </ul>
          <LegalH3>Timing, priority and failures</LegalH3>
          <p>Generation is automated and usually takes a few minutes, longer at busy times or for long documents and topics that need research. Pro and Ultra documents are processed with priority, and all their paid reels are made at once; on other plans, a few reels are made at a time. Occasionally generation fails, for example because a file can’t be read, a provider is unavailable or a script can’t be written. To protect the Service, there are limits: each document can be read and planned a limited number of times, each reel has a limited number of attempts ({LIMITS.maxReelAttempts} today), and you can retry a document a limited number of times each day ({LIMITS.retriesPerDocumentPerDay} today). A reel that fails for good returns its Credit automatically (<See id="credits" />). You can also stop a document while it is being made; reels already made are kept, and the Credits for reels you stopped stay spent but can be used to resume them with Retry at no extra charge.</p>
          <LegalH3>Your library and study features</LegalH3>
          <p>Your documents and reels appear in your library and studio. The Service may also include study features such as a feed of your reels, quizzes, a daily review question drawn from your reels, streaks, games and reminders. Some of these keep information only on your device (for example, a streak or a game score), so they may reset if you clear your browser or switch devices.</p>
          <LegalH3>Private by default</LegalH3>
          <p>Your documents and reels are private to your account by default. They are not published and are not shown to other users unless you create a Share Link for a reel (<See id="sharing" />) or, as a Manager, add a document to a team you run (<See id="teams" />). The limited ways in which we may access them are described in <See id="your-content" />.</p>
          <LegalH3>Voices and music</LegalH3>
          <p>Voices used in reels are synthetic. They are not the voices of real people, and any resemblance to a real person’s voice is unintended. Music used in reels is licensed or created for Unspool and may only be used as part of the reel. Illustrations are generated by AI from short scene descriptions and are not photographs of real events or people.</p>
        </Section>

        <Section id="signed-out">
          <LegalSummary>You can try a few preview documents without an account. They are tied to your browser and deleted after a week unless you sign up in the same browser.</LegalSummary>
          <p>You can try Unspool before creating an account. Signed out, you can start a small number of preview documents (currently up to 3 per browser and up to 6 per network connection in any 24 hours) and watch their first reel. To go further, you need a free account.</p>
          <ul>
            <li><strong>How previews are linked to you.</strong> Previews are tied to your browser by a signed cookie that lasts 30 days. If you create an account or sign in in the same browser, your previews move into your account. If you open a sign-in link in a different browser, previews do not move.</li>
            <li><strong>Previews are deleted.</strong> Preview documents that are never attached to an account are deleted automatically after {LIMITS.anonymousRetentionDays} days, along with their reels.</li>
            <li><strong>Shared computers.</strong> Anyone using the same browser before you sign in can see previews made in it. Don’t make previews from private material on a shared or public computer.</li>
            <li><strong>Limits and rules still apply.</strong> Previews are subject to the content rules, the prohibited uses and the other limits in these Terms. Repeated content-rule breaches from signed-out visitors can pause signed-out uploads from that network (<See id="content-rules" />).</li>
          </ul>
        </Section>

        <Section id="ai-output">
          <LegalSummary>AI writes your reels and can get things wrong. Unspool is for learning, not professional advice, and it can’t guarantee grades. Check anything important against the original.</LegalSummary>
          <LegalH3>Reels are written by AI and can be wrong</LegalH3>
          <p><strong>Every reel, script, quiz, title, research note, illustration and voiceover is generated automatically by AI models, without review by a person.</strong> We instruct the models to stay faithful to your document and not to invent facts, but AI models can still misread a document, get numbers, names, formulas, units, dates or quotations wrong, mislabel a graph or diagram, leave out important detail, nuance, exceptions or caveats, oversimplify, mix up two ideas, state something with more confidence than the original does, or produce content that is outdated, biased, inappropriate or offensive. Quiz questions and their marked answers can be wrong. A voiceover can mispronounce words or read a number or symbol incorrectly. Illustrations, diagrams, analogies, examples and stories are illustrative only and are not evidence of anything in your document.</p>
          <LegalH3>Typed topics rely on the web</LegalH3>
          <p>When you type a topic, the study notes behind your reels are researched and written by an AI model from web sources it finds. Those sources may be inaccurate, incomplete, biased, outdated or not suitable for your course, the model may misunderstand or misstate them, and the reels do not list the sources used. Treat reels made from a topic as a starting point, not an authority, and check them against your textbook, your teacher or another reliable source.</p>
          <LegalH3>Educational and informational use only</LegalH3>
          <p><strong>Unspool is a study and comprehension aid for educational and informational use. It is not advice.</strong> Nothing in a reel or anywhere else in the Service is legal, financial, tax, investment, accounting, medical, health, psychological, nutritional, pharmaceutical, safety, engineering, academic or other professional advice, even when the document you uploaded is a contract, a policy, a lease, a medical leaflet, a prescription, a safety procedure, a financial statement or an exam syllabus. Using the Service does not create any professional relationship between you and us.</p>
          <ul>
            <li>Don’t rely on a reel to make a decision that matters, sign anything, take or stop any treatment or medication, operate machinery or equipment, handle hazardous materials, give first aid, invest, file a tax return, meet a legal deadline, or answer an exam or assessment question.</li>
            <li>In an emergency, contact your local emergency services. If you have questions about your health, your rights or your money, talk to a qualified professional.</li>
          </ul>
          <LegalH3>No guarantee of results</LegalH3>
          <p>We do not promise that using Unspool will improve your understanding, memory, study time, grades, test or exam results, course outcomes, admissions, qualifications or career. How well you learn depends on many things outside our control, including the material, your teacher, your course and how you use the Service.</p>
          <LegalH3>Always check the original</LegalH3>
          <p>For anything important, read the original document and, where appropriate, ask a qualified professional, your teacher or the document’s author. <strong>You are solely responsible for how you use Output and for checking that it is accurate, complete, current and suitable for your purpose before you rely on it, share it or act on it.</strong></p>
          <LegalH3>Outputs are not unique</LegalH3>
          <p>Because of how AI works, the same or similar Output may be generated for other users from similar material, and Output may reflect limitations or biases in the AI models we use, which we do not control. We do not claim that Output is original, unique or free of third-party rights, and we do not promise that it can be protected by copyright.</p>
          <LegalH3>Reporting a problem</LegalH3>
          <p>If a reel contains something harmful, offensive or seriously wrong, you can delete it (by deleting its document), edit it if your plan includes editing, or tell us at <Mail to={CONTACT} />. We are not obliged to correct or regenerate Output, and a reel you are unhappy with does not entitle you to a refund (<See id="refunds" />).</p>
        </Section>

        <Section id="your-content">
          <LegalSummary>Your documents stay yours. You let us process them only to make, show and protect your reels and to run the Service. We do not use your content to train AI models. You are responsible for having the right to upload it.</LegalSummary>
          <LegalH3>You keep ownership</LegalH3>
          <p>As between you and Unspool, you own your Documents, and we do not claim ownership of the reels generated for you. Whether AI-generated material can be protected by copyright varies by country, and similar outputs may be generated for other people, so we can’t promise that a reel is unique, original or protectable. Our templates, formats, animations, illustrations’ style, music, characters, software and other parts of the Service that appear in a reel remain ours or our licensors’ (<See id="intellectual-property" />), and you may use them only as part of the reel and as these Terms allow.</p>
          <LegalH3>The license you give us</LegalH3>
          <p>To run the Service we need your permission to handle Your Content. You grant Unspool a worldwide, non-exclusive, royalty-free, fully paid license, sublicensable only to the service providers that help us run the Service (such as those listed in the Privacy Policy), to host, store, copy, process, transmit, analyze, reformat, adapt, translate into speech and video, display and perform Your Content, and to create derivative works from it (that is, the reels), only as needed to:</p>
          <ul>
            <li>provide the Service to you, including making, storing and showing your reels, applying your edits and reel style, and keeping your library;</li>
            <li>show a reel to anyone you share it with through a Share Link, and to the Members of any team you add it to as a Manager;</li>
            <li>operate, maintain, secure, support, troubleshoot and improve the Service, for example to investigate why a reel failed, to fix a bug, to check content against our rules, to prevent abuse or to answer a support request you sent; and</li>
            <li>comply with the Law, respond to valid legal process and enforce these Terms.</li>
          </ul>
          <p>This includes sending Your Content to the service providers listed in our Privacy Policy, in the limited form described there, so that they can do that work for us (for example, the AI Providers that check content, read scans, research topics and write scripts, and the text-to-speech and image providers that voice and illustrate reels).</p>
          <p>We do not use your content to train AI models, we do not sell it, and we do not make it public unless you create a Share Link. Improving the Service, as described above, never includes using your content to train or improve AI models.</p>
          <LegalH3>How long the license lasts</LegalH3>
          <p>The license ends for each item of Your Content when you delete it or your account, except for copies that remain for a short time in our providers’ backups and logs, copies we must keep to comply with the Law, copies needed to resolve a dispute, investigate a breach of these Terms or enforce them, and copies that other people have already made of a reel you shared (which we cannot recall). The license for a Share Link ends when you turn the link off.</p>
          <LegalH3>Your promises about your content</LegalH3>
          <p>You are solely responsible for Your Content and for the consequences of uploading, processing and sharing it. Each time you upload a file, type a topic, paste text, write an edit request, create a Share Link or add a document to a team, you promise that:</p>
          <ul>
            <li>you own it, or you have all the rights, licenses, consents and permissions needed to upload it, to have it processed in the way described in these Terms and the Privacy Policy, and (if you share it) to make the reel available to others;</li>
            <li>uploading, processing and sharing it does not and will not break any Law, contract, license, terms of use, confidentiality obligation (such as a non-disclosure agreement, exam rules, your school’s or employer’s policies) or anyone else’s rights, including copyright, trademark, trade secret, privacy, data protection and publicity rights;</li>
            <li>if it contains other people’s personal information, you have a lawful basis to share it with us for this purpose, you have given them any notice the Law requires, and you have obtained any consent the Law requires; and</li>
            <li>it complies with the content rules and prohibited uses in <See id="content-rules" /> and <See id="acceptable-use" />.</li>
          </ul>
          <LegalH3>Other people’s personal and confidential information</LegalH3>
          <p>Don’t upload other people’s personal, private or confidential information (such as a classmate’s notes, a patient’s records, a client’s file, or an employer’s confidential documents) unless you have the right to. Where you do upload personal information about others, you are responsible for it as described in the Privacy Policy, and we process it only on your instructions to make your reels.</p>
          <LegalH3>Sensitive and regulated data</LegalH3>
          <p>Unspool is not designed for regulated or highly sensitive data, and we do not offer special protections for it. Don’t upload patient health records, payment card numbers, bank details, government ID numbers, passwords or secrets, children’s records, classified or export-controlled material, or other data that you are legally required to protect in a particular way, unless you are permitted to and accept that it will be processed as described in our Privacy Policy. We are not your “business associate” under HIPAA, we are not a “school official” under FERPA, and we do not sign agreements of those kinds.</p>
          <LegalH3>No duty to monitor, and our right to remove</LegalH3>
          <p>Automated systems process your documents. A person at Unspool does not review your documents or reels before they are made, and we have no obligation to monitor, pre-screen or review any content. However, our administrative tools list documents (including their file names, the account they belong to, their status and any errors) and allow the person who operates Unspool to open a document’s reels in a read-only view. We use that access only to run, support, fix and protect the Service, to check content against our rules, to investigate a suspected breach of these Terms, a security issue or a report we received, to respond to a legal request, or to protect people. We may, at our sole discretion and without notice, block, remove or disable any content, Share Link or team, or refuse to process any document, if we reasonably believe it breaks these Terms or the Law, infringes someone’s rights, or creates risk for us, our providers, our users or anyone else. We are not responsible for content that you or other users upload or share.</p>
          <LegalH3>Keep your own copies</LegalH3>
          <p>Unspool is not a backup or file-storage service. Keep your own copies of your original documents. We may delete content as described in these Terms and the Privacy Policy, and generation results are not guaranteed.</p>
        </Section>

        <Section id="content-rules">
          <LegalSummary>Study material is welcome, even on hard subjects; sexual, violent, hateful, dangerous and doxxing material is not. An automated check blocks breaches, each block is a strike, and too many strikes in a month pause uploads. You can ask a person to review a block.</LegalSummary>
          <p>Unspool is for study material. To keep the Service safe and lawful, and to meet the usage policies of the AI Providers we rely on, everything you upload, type or paste, and every edit request, is checked by an automated AI system before it goes on to research, script writing or voiceover. Notes researched from the web for a topic are checked too.</p>
          <LegalH3>What is not allowed</LegalH3>
          <p>We block material that is mainly any of the following:</p>
          <ul>
            <li>sexual content involving anyone under 18, in any form (always blocked, and reported where the Law requires);</li>
            <li>sexually explicit or erotic material, pornography or sexual roleplay;</li>
            <li>graphic gore or violence presented for its own sake, or praise of real attacks;</li>
            <li>instructions that help someone make weapons, explosives or poisons, make or buy illegal drugs, hack or steal, or hurt themselves or others;</li>
            <li>encouragement of suicide, self-harm or eating disorders;</li>
            <li>hate speech, slurs or harassment aimed at people or groups, or extremist propaganda or recruitment; and</li>
            <li>an attack on, threat to, or private information about a real private person.</li>
          </ul>
          <LegalH3>What is allowed</LegalH3>
          <p>Normal study material is allowed, even on difficult subjects: for example, the history of wars and genocide, sex education and reproduction, pharmacology and drug policy, criminal law, literature with mature themes, cybersecurity concepts, health classes on suicide prevention or mental health, and religion and politics taught as a subject. Ordinary notes, textbooks, slides and topics are allowed. The automated check is told to allow material when it is unsure whether it is study material.</p>
          <LegalH3>What happens when something is blocked</LegalH3>
          <ul>
            <li>A blocked document fails with a message saying it goes against our content rules, and nothing more is made from it. A blocked edit request is refused, and the reel stays as it was.</li>
            <li>A blocked upload, typed topic, paste or edit request counts as a strike against your account (or, if you were signed out, against signed-out uploads from your network). An upload blocked by the content rules is not given back and does not free up a free document or upload. A block does not count as a strike when the check returned no answer at all, or when it was caused by notes researched from the web rather than by what you typed.</li>
            <li>If several strikes are recorded within a set period, uploads are paused for that account (or for signed-out uploads from that network) until enough of them are old enough to drop out of that period. The app tells you when uploads are paused. While uploads are paused you can still watch reels you already have.</li>
            <li>Serious or repeated breaches can also lead to suspension or termination under <See id="termination" />, and we may report illegal content, such as child sexual abuse material, to the authorities.</li>
          </ul>
          <LegalH3>The check can make mistakes</LegalH3>
          <p>Automated checks are not perfect. They can block legitimate study material, and they can miss material that breaks these Terms. Long documents are checked in pieces, and for very long documents a spread of pieces is checked rather than every word, so passing the check does not mean that content is allowed, and you remain responsible for what you upload. If you think something was blocked by mistake, email <Mail to={CONTACT} /> from the address on your account with the name of the document and when you uploaded it, and a person will look at it. If we agree it was a mistake, we will remove the strike; we are not obliged to reprocess the document, and a mistaken block does not entitle you to a refund.</p>
        </Section>

        <Section id="acceptable-use">
          <LegalSummary>Don’t upload illegal or infringing material, attack or scrape the Service, get around limits with extra accounts or tricks, abuse payments, resell access, or use Unspool to build a competing AI.</LegalSummary>
          <p>Use Unspool fairly, lawfully and for its intended purpose. In particular, you must not, and must not help, encourage or allow anyone else to:</p>
          <LegalH3>Illegal, harmful or infringing content</LegalH3>
          <ul>
            <li>upload, type, generate or share anything illegal, or anything that breaks the content rules in <See id="content-rules" />, including content that sexually exploits or endangers children, promotes terrorism or violent extremism, incites violence or hatred, or harasses, threatens, bullies, stalks or defames anyone;</li>
            <li>upload material that infringes someone else’s copyright, trademark, trade secret, privacy, publicity or other rights, or that you obtained unlawfully or in breach of a duty of confidence (for example, a leaked exam paper or a stolen document);</li>
            <li>upload other people’s confidential or personal information without the right to do so, or use the Service to dox, profile, track or expose anyone;</li>
            <li>use the Service to create content that is sexually explicit, that promotes self-harm, eating disorders or dangerous activities, that gives instructions for weapons, drugs, hacking or other serious harm, or that is designed to deceive (such as disinformation, fake reviews, fake news, academic fraud or the impersonation of a real person or organization);</li>
          </ul>
          <LegalH3>Attacks on the Service</LegalH3>
          <ul>
            <li>upload malware, viruses or other harmful code, or files designed to exploit, crash, overload or slow down our systems or our providers’ systems (such as decompression bombs, malformed files, or files that claim to be one type but are another);</li>
            <li>include instructions in a document, topic, paste, file name, edit request, display name, team name or setting intended to manipulate an AI model into ignoring its instructions, revealing system information, producing harmful output or acting outside its purpose (“prompt injection” or “jailbreaking”);</li>
            <li>probe, scan or test the vulnerability of the Service except as allowed in <See id="security" />, or breach, disable or get around any security, authentication or access control;</li>
            <li>access or try to access another person’s account, documents, reels, teams or Share Links that weren’t shared with you, guess or brute-force Share Links, team codes, sign-in codes or passwords, or use someone else’s sign-in link;</li>
            <li>interfere with or disrupt the Service, its servers or networks, or the AI Providers and other services it relies on, including through denial-of-service attacks, flooding, spamming our endpoints or sending fake analytics or notification data;</li>
          </ul>
          <LegalH3>Limits, payments and free offers</LegalH3>
          <ul>
            <li>bypass, evade or manipulate any paywall, credit system, upload limit, rate limit, daily limit, queue, strike, trial rule or other restriction, including by creating or using multiple accounts, sharing accounts, rotating networks, IP addresses or devices, using proxies or VPNs for that purpose, clearing cookies to reset limits, or manipulating requests;</li>
            <li>create multiple accounts or use multiple payment cards to farm free documents, Free Reels, free trials, promotions or referral benefits;</li>
            <li>file chargebacks or payment disputes for charges you authorized, for charges that are final under these Terms, or to get something for free, or use a payment method you are not authorized to use;</li>
            <li>resell, sublicense, rent, lease, share, time-share or otherwise make the Service, your account, credits or plan available to anyone else, or offer Unspool as a service to others, without our written agreement;</li>
          </ul>
          <LegalH3>Automated access and copying</LegalH3>
          <ul>
            <li>scrape, crawl, spider, harvest, frame or mirror the Service or any content on it, or use bots, scripts, headless browsers or other automated means to access, use or create accounts on it, except through features we provide for that purpose (search engines may crawl our public pages in line with our robots.txt file);</li>
            <li>reverse engineer, decompile, disassemble, copy or adapt the Service or any part of it (including our prompts, templates and formats), or try to extract our source code or model instructions, except where the Law expressly allows this despite this restriction;</li>
            <li>use the Service or its Output to build, train, fine-tune, benchmark or improve a competing product or any AI model, or to collect data about the Service for competitive purposes;</li>
            <li>remove, obscure or alter any watermark, copyright notice, trademark or attribution in a reel or on the Service;</li>
          </ul>
          <LegalH3>Misuse of sharing and Teams</LegalH3>
          <ul>
            <li>use reels, Share Links or teams to send spam, advertising, phishing, scams or chain messages, to drive traffic artificially, or to host content for distribution to the public at large rather than for study;</li>
            <li>add documents to a team, or join a team, without the right to do so, or use team progress information for any unlawful or discriminatory purpose;</li>
          </ul>
          <LegalH3>Everything else</LegalH3>
          <ul>
            <li>use the Service in a way that breaks any Law, the usage policies of the AI Providers it relies on, or the terms of the payment and sign-in providers it uses, or that could expose us, our providers or other users to harm or legal liability; or</li>
            <li>attempt, assist or encourage any of the above.</li>
          </ul>
          <p>We may investigate suspected breaches of this section, and we may act on them under <See id="termination" />, including without notice. We may also cooperate with law enforcement and other authorities as described in <See id="legal-requests" />.</p>
        </Section>

        <Section id="academic-integrity">
          <LegalSummary>Use Unspool to understand material, not to cheat. Follow your school’s and exam rules on AI, and only upload course materials you’re allowed to use.</LegalSummary>
          <p>Unspool is meant to help you understand and revise material, not to do your work for you. When you type a topic or paste an assignment, the Service is designed to explain the ideas involved, not to write answers for you to hand in.</p>
          <ul>
            <li>Follow the rules of your school, university, employer, exam board or course, including any rules about using AI tools. Don’t use the Service where AI tools are not permitted, including during an exam, test, quiz or other assessment.</li>
            <li>Don’t submit reels, scripts, research notes or quiz answers as your own work, and don’t present Output as if a person wrote or checked it.</li>
            <li>Course materials, textbooks, slides, lecture recordings and instructor notes are often protected by copyright or by your institution’s rules. Check that you are allowed to upload them for your personal study before you do, and don’t share reels made from them unless you are allowed to.</li>
            <li>If your institution asks whether you used Unspool, answer honestly. We are not responsible for any academic, disciplinary or employment consequences of how you use the Service.</li>
          </ul>
        </Section>

        <Section id="sharing">
          <LegalSummary>A Share Link lets anyone with it watch one reel. Your document title is hidden unless you turn it on, you can switch a link off at any time, and you are responsible for what you share.</LegalSummary>
          <p>You can create a Share Link for any reel you can play. Anyone who has the link can watch that reel, without an account, on any device. Share Links use a random code that is hard to guess, they are not listed by us, and we ask search engines not to index the pages they open. But they are public: anyone you send the link to can forward it, post it or show it to others, and we can’t control who ends up seeing it.</p>
          <LegalH3>What a Share Link shows</LegalH3>
          <ul>
            <li>The reel itself: its title, hook, script, captions, quiz, voiceover and video.</li>
            <li>Your document’s title, but only if you turn that option on. It is off by default, and it can’t be turned on for a document the Service classified as sensitive.</li>
            <li>An invitation to try Unspool. When the link is posted in a messaging app or social network, the preview card shows the reel’s hook.</li>
          </ul>
          <p>A Share Link does not show your uploaded file, its file name, your other reels, how many reels the document has, your account, your name or your email address. It always shows the current version of the reel, so if you edit the reel later, people with the link see the edited version.</p>
          <LegalH3>Views</LegalH3>
          <p>We count how many times each Share Link is opened (counting at most one view per network connection a day) and show you that number. We don’t tell you who watched.</p>
          <LegalH3>Limits</LegalH3>
          <p>Only reels you can play can be shared; locked reels can’t. Each reel has at most one active Share Link at a time, and the number of new Share Links you can create in any rolling 24-hour period is limited.</p>
          <LegalH3>Turning a link off</LegalH3>
          <p>You can turn off (revoke) a Share Link at any time, after which its page stops working straight away and the audio and video it used stop playing within minutes, because the media links on a shared page expire about 20 minutes after the page is opened. Deleting the reel’s document or your account also turns off every Share Link for it. A link also stops working if the reel stops being playable on your account. Copies that someone has already downloaded, recorded, screenshotted or re-posted are outside our control.</p>
          <LegalH3>You are responsible for what you share</LegalH3>
          <p>Only share reels made from material you are allowed to share. A reel can reveal the contents of the underlying document, including personal, confidential or copyrighted information, so check it before you share. You are responsible for any consequences of sharing, including any claim that a shared reel infringes someone’s rights (<See id="indemnity" />).</p>
          <LegalH3>Reports and takedowns</LegalH3>
          <p>Every shared reel has a “Report this reel” link. We may disable any Share Link, at our sole discretion and without notice, that we reasonably believe breaks these Terms or the Law, infringes someone’s rights, is being used for spam, scams or abuse, or creates risk for us or others. Copyright complaints are handled under <See id="copyright" />.</p>
          <LegalH3>Attribution</LegalH3>
          <p>When someone opens a Share Link, follows its invitation to Unspool and then creates an account, we may record which link brought them, to understand how people find Unspool (see the Privacy Policy). Unless we announce a specific referral program with its own terms, this does not earn anyone credits, money or other rewards (<See id="promotions" />).</p>
        </Section>

        <Section id="plan-features">
          <LegalSummary>Reel style comes with every paid plan and the trial; editing reels comes with Pro and Ultra and costs a credit per edit. Downloads are not switched on yet.</LegalSummary>
          <p>Some features are only available on certain plans. Today, reel style is included with Plus, Pro and Ultra (including the free trial), and reel editing with Pro and Ultra.</p>
          <LegalH3>Reel style</LegalH3>
          <p>You can change how your reels look, such as the caption style, font, accent color and caption position. Your style applies to your reels when you watch them in the app and may not apply to every format, Share Link or download. If your plan stops including reel style, your reels go back to the standard look; we keep your saved style in case you come back.</p>
          <LegalH3>Editing a reel</LegalH3>
          <ul>
            <li>You can ask the AI to rewrite one of your reels that you can play (for example, “make it simpler” or “add an example”), in up to 300 characters.</li>
            <li>Each edit uses one Credit, taken from your weekly Allowance first and then from your top-up credits. The Credit is returned if the edit fails. While an edit is being made, the reel shows as updating; if it fails, the previous version stays.</li>
            <li>You can request up to 40 edits a day. Edit requests count toward that limit even if the edit fails or is refused.</li>
            <li>Edit requests are checked against the content rules like any upload (<See id="content-rules" />), and a refused edit request can count as a strike. Edits are subject to the same AI limitations as any reel (<See id="ai-output" />).</li>
            <li>Editing replaces the reel’s script, voiceover and video. Any Share Link for the reel shows the new version, and any earlier downloaded copy we hold is deleted.</li>
          </ul>
          <LegalH3>Longer reels, larger documents, priority and no watermark</LegalH3>
          <p>Pro and Ultra get longer reels (the first reel of each document is always standard length so it is ready quickly) and priority processing. All paid plans read larger documents (<See id="service" />) and make videos without the Unspool watermark. Ultra subscribers may get early access to new features (<See id="beta" />).</p>
          <LegalH3>Downloads</LegalH3>
          <p>We may let you download reels as video files. Downloads are not switched on today. If and when they are: you can download only your own reels that you can play; recording can take several minutes; a daily limit applies (10 a day per account when this was written); downloaded videos never show your file name, and show no document title at all for a document classified as sensitive; and downloaded reels may be used only as allowed in <See id="intellectual-property" />. You are responsible for any copy you download, post or send.</p>
          <LegalH3>When your plan changes</LegalH3>
          <p>Which features belong to which plan can change (<See id="availability" />). If your plan no longer includes a feature, for example because you downgrade, your trial ends, a payment fails or your subscription ends, you lose access to it from then on. Reels already made stay available, but reels made after the change follow the rules of your new plan (for example, they may carry the free plan’s watermark and be standard length).</p>
        </Section>

        <Section id="limits">
          <LegalSummary>Unspool runs paid AI services for every document, so there are limits on how much anyone can do in a day, on every plan. They stop abuse and keep the free plan possible. The current numbers are in the app and may change.</LegalSummary>
          <p>Every document you start runs paid services: content checks, reading, research, script writing, voiceover and illustration. To keep the Service affordable and fair, and to stop people abusing the free plan or attacking the Service, we apply usage limits. This section describes them as a policy. The numbers mentioned elsewhere in these Terms are the ones in effect today; we may change them at any time (<See id="availability" />), and the app tells you when you reach one.</p>
          <LegalTable
            head={["Limit", "What it covers", "Why it exists", "When you reach it"]}
            rows={[
              ["Signed-out previews", "A few preview documents per browser and per network connection in any 24 hours", "Lets people try Unspool while keeping costs down", "You are asked to create a free account"],
              ["Free document", "One free document per account, ever", "The free plan’s core allowance", "New uploads join the free queue"],
              ["Free queue", "How many uploads a free account can queue in any rolling 24 hours, plus a daily cap per network connection", "Stops the queue being filled with junk", "Try again later, buy a top-up or upgrade"],
              ["Free Reels", "A small number a day, spaced a few minutes apart, resetting at midnight US Eastern Time, plus a daily cap per network connection", "Keeps the free plan sustainable", "The next Free Reel unlocks after the wait or the next day"],
              ["New free accounts per network", "How many new free accounts’ first documents can come from one network connection a day", "Stops one person creating many free accounts", "Try again the next day or upgrade"],
              ["Uploads on paid plans", "Uploads in any rolling 24 hours (fewer during the free trial)", "Fair use", "Try again once the 24 hours have passed"],
              ["Starting documents quickly", "How many documents an account (or, signed out, a network connection) can start in a few minutes and in an hour", "Stops bursts of costly requests", "Wait a few minutes or an hour"],
              ["Retries and attempts", "Retries per document a day, attempts per reel, and how many times a document can be read and planned", "Stops a broken file from running up costs forever", "The document or reel stays failed; try a different file"],
              ["Reel edits", "Edits per account a day (Pro and Ultra)", "Each edit runs the writer and the voice again", "Try again the next day"],
              ["Share Links", "New Share Links in any rolling 24 hours", "Stops link spam", "Try again later"],
              ["Teams", "Teams per Manager, people per Team, and join attempts per account and network a day", "Keeps teams manageable and codes unguessable", "Ask your Manager for the link, or try the next day"],
              ["Checkout and billing", "How often checkout or the billing portal can be opened in an hour", "Stops abuse of our payment set-up", "Wait a few minutes"],
              ["Content strikes", "Uploads blocked by the content rules within 30 days", "Keeps the Service safe", "Uploads pause until older strikes expire (see the content rules)"],
              ["Notifications", "How many devices an account can have notifications on", "Keeps notifications manageable", "The oldest device stops getting them"],
            ]}
          />
          <ul>
            <li><strong>How limits are counted.</strong> Limits are counted on our servers in records that deleting a document or an account does not reset. Some limits are counted per account, some per browser and some per network connection, using a scrambled, one-way hashed version of your IP address (for IPv6, a block of addresses is treated as one connection), so people sharing a network may share an allowance.</li>
            <li><strong>Limits fail safe.</strong> If our systems can’t check a limit at a particular moment, the action is refused rather than allowed, and you can try again shortly.</li>
            <li><strong>No getting around limits.</strong> Getting around a limit (for example, with extra accounts, other people’s accounts, rotating networks or clearing cookies) breaks these Terms (<See id="acceptable-use" />).</li>
            <li><strong>Exceptions.</strong> We may lift or relax limits for some accounts or for everyone for a time, for example for testing, support or a promotion. That does not create a right to the same treatment later.</li>
            <li><strong>No compensation.</strong> Reaching a limit does not entitle you to a refund, a credit or any other compensation (<See id="refunds" />).</li>
          </ul>
        </Section>

        <Section id="teams">
          <LegalSummary>Teams let an organization share training reels with its people. Managers can see each Member’s name, masked email and progress on the Team’s training. Members can leave at any time.</LegalSummary>
          <p>Unspool for Teams lets an organization share training reels with its people and see their progress. A <strong>Team</strong> is a group created in the Service; a <strong>Manager</strong> is someone who runs a Team; a <strong>Member</strong> is someone who joined one.</p>
          <LegalH3>Who can create Teams</LegalH3>
          <p>Creating Teams is available only to accounts we have enabled for Unspool for Teams (you can ask for a demo on our <Link href="/teams">Teams page</Link>). Anyone with an Unspool account can join a Team with its invite link or code. Unspool for Teams may be offered under a separate written agreement or order with the organization, which may set its own price and terms; where that agreement conflicts with these Terms, it applies. We may enable, limit or turn off Unspool for Teams for any account. A Team works only while the account that created it still has Unspool for Teams turned on.</p>
          <LegalH3>How Teams work</LegalH3>
          <ul>
            <li>There are limits on how many Teams a Manager can run and how many people each Team can have; the app tells you when you reach one.</li>
            <li>Each Team has a {JOIN_CODE_LENGTH}-character invite code and link. Before anything is shared with a Team’s Managers, the invite page asks you to confirm that you want to join the named Team. To prevent guessing, the number of attempts to join is limited per account and per network connection each day.</li>
            <li>Managers can add documents they made themselves to the Team’s training list. Members can then watch the reels of those documents that the Manager can play. Members see the document’s title, not its file name, page count or upload date.</li>
            <li>Managers can remove a document from the training list (progress already recorded is kept), make a new invite code (old links and codes stop working), and remove Members (which also changes the code). Members can leave a Team at any time. The person who created a Team can’t be removed from it.</li>
          </ul>
          <LegalH3>What Managers can see</LegalH3>
          <p>When you are signed in and watch a reel of your own document or of a Team’s training document, we record that you watched it and your first answer to its quiz (later answers don’t replace it). Managers of a Team you belong to can see, for that Team’s training documents: your display name (the name on your account or from your Google sign-in, if you have one), a masked version of your email address (for example, the first one or two characters and the domain), your role, and how many reels you watched, how many quiz questions you answered and how many you got right. Members can see their own progress. Managers cannot see your other documents or reels, your full email address, or anything else in your account. By joining a Team, you agree that this information will be visible to its Managers.</p>
          <LegalH3>Managers’ responsibilities</LegalH3>
          <ul>
            <li>You must have the right to add each document to a Team and to make it available to all its Members, and the right to see Members’ progress. Where the Law requires, you are responsible for telling Members (for example, employees or students) that their progress is visible, and for having a lawful basis to use it.</li>
            <li>Don’t use team progress as the only basis for decisions that have legal or similarly significant effects on someone, such as hiring, firing, discipline or grading. Reels and quizzes are AI-generated and can be wrong (<See id="ai-output" />), and progress records only what the Service can see.</li>
            <li>Keep invite links and codes to the people you mean to invite, and change the code if it is shared more widely.</li>
            <li>You are responsible for your Team’s activity and for the documents you add, and the indemnity in <See id="indemnity" /> covers them.</li>
          </ul>
          <LegalH3>Data protection for organizations</LegalH3>
          <p>When an organization uses Unspool for Teams, we process its Members’ Team membership and progress, and any personal data in the training documents its Managers add, on the organization’s behalf. Our <Link href="/dpa">Data Processing Addendum</Link> governs that processing, including for organizations subject to the GDPR, the UK GDPR, Swiss law or US state privacy laws. It forms part of these Terms and applies automatically when a Manager creates a Team or adds a training document for an organization, and a Manager who does so confirms that they are authorized to accept it for the organization. Everything else in each person’s Unspool account remains governed by these Terms and our Privacy Policy, with us as the controller.</p>
          <LegalH3>When things end</LegalH3>
          <p>If a Manager deletes a training document or their account, Members lose access to it. Teams created by an account are deleted when that account is deleted. If a Member deletes their account, their membership and progress are deleted. We may suspend or remove any Team under <See id="termination" />.</p>
        </Section>

        <Section id="free-plan">
          <LegalSummary>The free plan gives you one free document, then a queue for more, and a few free reels a day that unlock one at a time and reset at midnight US Eastern. Free documents are stored for a limited time, and we email you at least {RETENTION_NOTICE_DAYS} days before any are deleted. Some limits are shared by everyone on the same network.</LegalSummary>
          <p>You can use Unspool for free with a free account and no payment card. The free plan is offered at our discretion, it has no guaranteed level of service, and its limits are designed to keep the Service affordable while stopping abuse. On the free plan:</p>
          <LegalH3>One free document</LegalH3>
          <p>A free account can unspool one document for free: the first document it makes (including a signed-out preview that moves into the account when you sign up). Deleting that document doesn’t give it back. If a file can’t be read at all, its upload is normally given back as described in <See id="service" />, but an upload blocked by the content rules is not.</p>
          <LegalH3>The free queue</LegalH3>
          <p>After your free document, you can still upload, but each new upload joins a queue instead of starting straight away. A queued document waits until your next Free Reel is available and nothing else of yours is still being set up; then the Studio shows it under “Ready to make” with a Ready button, and it is only made when you tap Ready. Queued documents start one at a time, oldest first. The number of uploads you can queue in any rolling 24-hour period is limited (the app tells you when you reach it), and the number of queued free uploads from one network connection is also capped each day.</p>
          <LegalH3>Free Reels</LegalH3>
          <ul>
            <li><strong>Reel 1 of each document is free.</strong> It is made as soon as a Free Reel is available and can be watched when it is ready.</li>
            <li><strong>Free Reels play once.</strong> On the free plan, you can watch each Free Reel through once. Watching it again needs a paid plan or the free trial.</li>
            <li><strong>Then one reel at a time.</strong> A short time after a free reel of a document is unlocked (the app shows how long), you can unlock the next one; we make it when you open it.</li>
            <li><strong>A daily number of Free Reels.</strong> You can get a limited number of Free Reels each day across all your documents (the app shows how many you have left), and this cap includes each document’s first reel. The day resets at 12:00 AM US Eastern Time (New York time), not 24 hours after your last Free Reel.</li>
            <li><strong>Network limits.</strong> To stop people multiplying the free plan with extra accounts, there is also a daily cap on Free Reels across all accounts and signed-out previews on one network connection, and on how many new free accounts’ first documents can come from one network connection each day. These are counted using a scrambled, one-way hashed version of your IP address. People sharing a network (for example, at a school, an office or on some mobile networks) share these network allowances, so you may occasionally hit a network limit you didn’t cause.</li>
            <li>You can see the title and hook of every reel, including locked ones.</li>
          </ul>
          <LegalH3>Other free plan limits</LegalH3>
          <ul>
            <li>Free documents are read up to the free plan’s page and word limits, shown on our <Link href="/pricing">Pricing page</Link> (<See id="service" />). Free reels are standard length, and free videos carry a small Unspool watermark. Reel style and editing are not included. You can still share your reels.</li>
            <li>Starting many documents in a short time is limited on every plan (per account, or per network connection when signed out), because every start runs paid AI services. If you reach the limit, the app tells you how long to wait.</li>
            <li>Uploads paused under the content rules stay paused as described in <See id="content-rules" />.</li>
          </ul>
          <LegalH3>How long free documents are kept</LegalH3>
          <p>Storage on the free plan is limited. While your account is on the free plan (including after a paid plan or trial ends), a document and everything made from it (its reels, voiceovers, videos and Share Links) can be deleted when any of these applies:</p>
          <ul>
            <li><strong>Only your newest {FREE_STORAGE.keepNewest} are kept.</strong> If your account has more than {FREE_STORAGE.keepNewest} documents, the older ones can be deleted.</li>
            <li><strong>Each document is kept for {FREE_STORAGE.keepDays} days.</strong> A document can be deleted once it is more than {FREE_STORAGE.keepDays} days old.</li>
            <li><strong>Inactive accounts.</strong> If you haven’t signed in for {FREE_STORAGE.inactiveDays} days, all of your documents can be deleted. Your account itself stays open.</li>
          </ul>
          <p>Before we delete anything under these rules, we email the address on your account at least {RETENTION_NOTICE_DAYS} full days ahead, saying which documents are affected and the earliest date and time they can be deleted. To keep them, move to a paid plan before that date: while a paid plan or trial is active, these rules don’t apply. Deleted documents can’t be recovered, and deleting them doesn’t give back a free document, an upload or Free Reels you used. Keep your own copies of anything you need (<See id="your-content" />).</p>
          <LegalH3>Top-ups on the free plan</LegalH3>
          <p>A free account can buy top-up credits (<See id="credits" />). Top-up credits are spent before Free Reels and can pay for every reel of a document, and while you have top-up credits you can upload without joining the queue (within the daily upload limit).</p>
          <LegalH3>Changes and abuse</LegalH3>
          <p>We may change the number of Free Reels, the timing, the free document allowance, the queue or any other free limit at any time, for new and existing documents and accounts. We may also relax limits for everyone for a time; that does not change these Terms or create an ongoing right. We may withdraw the free plan, or limit, suspend or close free accounts, that we reasonably believe are being used to abuse it (for example, multiple accounts created by the same person).</p>
        </Section>

        <Section id="paid-plans">
          <LegalSummary>Plus, Pro and Ultra are billed weekly or yearly and give you weekly reel credits, bigger documents and extra features, all within fair-use limits.</LegalSummary>
          <p>Prices are shown in the app and on our <Link href="/pricing">pricing page</Link> before you buy, and the price, billing interval and any trial or promotion that apply to you are shown again on the Stripe checkout page before you pay. Paid plans are billed weekly or yearly and include a weekly Allowance of reel credits: 1 credit makes 1 reel, and a document uses one credit for each reel we plan for it (<See id="credits" />).</p>
          <p>Each plan’s weekly and yearly price, its weekly credits and its document limits are shown on our <Link href="/pricing">Pricing page</Link> and in the app, and the price that applies to you is shown again at checkout before you pay. We don’t repeat them here, so that this document never contradicts what you are actually offered.</p>
          <p>Prices are in US dollars and do not include any sales tax, VAT, GST or similar tax that may be added at checkout (<See id="taxes" />). A different price or a promotion shown to you at checkout takes precedence over the Pricing page for that purchase.</p>
          <LegalH3>What each plan includes</LegalH3>
          <ul>
            <li><strong>Plus:</strong> a weekly Allowance of credits, larger documents than the free plan, reel style, and videos without the watermark.</li>
            <li><strong>Pro:</strong> everything in Plus, with more credits each week and larger documents, longer reels, reel editing and priority processing.</li>
            <li><strong>Ultra:</strong> everything in Pro, with the most credits each week, the largest documents, and early access to new features.</li>
          </ul>
          <LegalH3>Yearly plans</LegalH3>
          <p>Yearly plans are paid once a year and get the same weekly credits as the weekly plan, which reset every 7 days from the start of your billing year. Unused weekly credits don’t carry over to the next week.</p>
          <LegalH3>Fair use</LegalH3>
          <p>Every plan is subject to limits that protect the Service and keep AI costs under control. They include a limit on uploads in any rolling 24-hour period (lower during the free trial), the limits on starting many documents in a short time described in <See id="free-plan" />, a daily limit on reel edits, a daily limit on new Share Links, and the per-file limits in <See id="service" />. The current limits are shown in the app or on our <Link href="/pricing">Pricing page</Link>, or the app tells you when you reach one. Words like “unlimited” or very large allowances, wherever they appear, are always subject to these limits and to these Terms. We may change fair-use limits as described in <See id="availability" />.</p>
          <LegalH3>Earlier plans</LegalH3>
          <p>Subscribers on the earlier monthly plan keep the price they signed up at and get Plus credits. Documents bought with the old one-time document unlock stay unlocked.</p>
          <LegalH3>When a subscription ends</LegalH3>
          <p>When a subscription ends (because you canceled, a payment failed and couldn’t be collected, a payment was refunded or disputed, or we ended it under these Terms), your account returns to the free plan. Reels already made stay available, documents bought with the old one-time unlock stay unlocked, and unused top-up credits stay on your account unless the subscription ended because your account was closed for a breach (<See id="termination" />). New reels follow the free plan rules in <See id="free-plan" />, paid features stop, and any weekly credits left are lost.</p>
        </Section>

        <Section id="auto-renewal">
          <LegalSummary>Subscriptions renew automatically every week or year at the current price until you cancel. You can cancel online at any time in Manage subscription, and it takes effect at the end of the period you’ve paid for.</LegalSummary>
          <p><strong>Your subscription renews automatically until you cancel it.</strong> When you subscribe, you agree that:</p>
          <ul>
            <li>your subscription will automatically renew at the end of each Billing Period, every week for a weekly plan and every year for a yearly plan, for another Billing Period of the same length;</li>
            <li>we (through our payment processor, Stripe) will charge the payment method you gave us, or any updated details your card issuer provides, the then-current price of your plan plus any applicable tax at the start of each new Billing Period, without further action from you; the price is the one shown for your plan and billing interval at checkout (our current prices are on our <Link href="/pricing">Pricing page</Link>), unless we change it with notice as described below;</li>
            <li>this continues until you cancel, and you authorize these recurring charges; and</li>
            <li>if you started with a free trial, the first charge happens when the trial ends unless you cancel before then (<See id="trials" />).</li>
          </ul>
          <LegalH3>How to cancel</LegalH3>
          <p>You can cancel online at any time. Go to your profile, choose “Manage subscription” to open the Stripe billing portal, and choose to cancel your plan. You can also email <Mail to={CONTACT} /> from the address on your account asking us to cancel, and we will do it as soon as reasonably practicable; canceling yourself in the billing portal is the fastest way and takes effect straight away.</p>
          <LegalH3>What canceling does</LegalH3>
          <ul>
            <li>When you cancel, your subscription stays active until the end of the Billing Period you have already paid for (or until the end of your trial) and then does not renew. You keep your plan and its credits until then. No further charges are made after you cancel, unless you subscribe again.</li>
            <li>Canceling stops future charges only. Nothing already paid is refunded or credited, including for the rest of the current Billing Period (<See id="refunds" />).</li>
            <li>Deleting your account does not cancel a subscription or trial. While one is active you need to cancel it in the billing portal first; until you do, the app won’t let you delete your account (<See id="leaving" />).</li>
            <li>Deleting the app or a bookmark from your phone, not using the Service, signing out or deleting a document does not cancel a subscription.</li>
          </ul>
          <LegalH3>Receipts and reminders</LegalH3>
          <p>Stripe emails a receipt for each payment. After a new subscription, an upgrade or a top-up, we also send a thank-you email saying what you now have; it isn’t a receipt. You can see your next renewal date, your payment history and your invoices in the billing portal at any time. Where the Law requires it, we will remind you before a yearly plan renews, and we will tell you about any change to the price or terms of your subscription before it applies to you (<See id="taxes" />, <See id="changes" />).</p>
          <LegalH3>Price changes</LegalH3>
          <p>We may change the price of a plan. If we do, we will tell you in advance by email or in the app, and the new price will apply from your next Billing Period that starts after the notice (and after any notice period the Law requires). If you don’t want to pay the new price, you can cancel before it takes effect; if you don’t cancel, you agree to pay the new price.</p>
        </Section>

        <Section id="trials">
          <LegalSummary>There is one free trial per account and per card (or Cash App account), and it needs a payment method. For its length (currently one day) you get the features of our highest plan (currently Ultra). We email you when it starts and again before it ends. If you don’t cancel before it ends, it becomes a paid weekly subscription to the plan shown on the offer and at checkout (currently Plus).</LegalSummary>
          <ul>
            <li><strong>What the trial is.</strong> We offer one free trial, for the length shown on the trial offer and at checkout. During the trial you get the features of the plan shown on the offer (currently Ultra) within the trial’s reel and upload limits (shown in the app), and your videos have no watermark.</li>
            <li><strong>A payment method is required.</strong> You must add a payment method accepted at checkout (such as a card or Cash App Pay) to start the trial. If we can’t check the payment method when the trial starts, the trial ends at once and the first week of the plan it becomes is charged straight away.</li>
            <li><strong>One trial per account and per payment method.</strong> Each account can have one free trial, and only if it has never had a trial or a subscription before. Each payment card, and each Cash App account, can be used for one free trial only, across all accounts: if it has already been used for a trial, the trial ends at once and the first week is charged straight away, and if that charge fails you get nothing. Trials are also limited to one per person and household, and are for new subscribers only.</li>
            <li><strong>What happens when it ends.</strong> <strong>Unless you cancel before the trial ends, it turns into a paid subscription to the plan shown on the trial offer and at checkout (currently Plus), at its weekly price (plus any applicable tax), your payment method is charged when the trial ends, and the subscription then renews automatically every week until you cancel</strong> (<See id="auto-renewal" />). The plan it becomes may be different from, and have fewer features than, the plan whose features you had during the trial.</li>
            <li><strong>Emails about your trial.</strong> When your trial starts, we email the address on your account to confirm it, with the date and time it ends, the price that will be charged and how to cancel. We also email you a reminder before the trial ends and you are charged: about a day before for longer trials, and about three hours before for a one-day trial; if you cancel first, we call that reminder off. These are service messages about your subscription, so unsubscribing from our announcements doesn’t stop them. Email can be delayed, filtered as spam or fail to arrive, and the reminder is a courtesy: the trial ends, and the first charge is made, at the time shown at checkout and in the confirmation, whether or not a reminder reaches you. If a reminder fails to arrive, that doesn’t make the charge invalid, but tell us at hello@unspool.cc and we will look at it.</li>
            <li><strong>Earlier offers.</strong> A trial started before this version of the Terms continues on the terms shown when it started. A free sample started on December 8, 2026 without a payment method is never charged and ends on its own.</li>
          </ul>
        </Section>

        <Section id="plan-changes">
          <LegalSummary>Upgrades happen at once and you pay the difference for the rest of the period; downgrades wait until the end of what you’ve paid for. Stripe shows the exact amount before you confirm.</LegalSummary>
          <p>You can switch between Plus, Pro and Ultra, and between weekly and yearly billing, at any time from the plans page. The switch is confirmed on a Stripe page that shows you the exact amount and when it applies before you confirm. Stripe works out whether a change counts as an upgrade or a downgrade from the price and the billing interval.</p>
          <LegalH3>Upgrading</LegalH3>
          <p>Upgrading (to a plan that costs more for the same interval) takes effect straight away. You pay the difference for the rest of your current Billing Period at once: the price of the new plan for the time left, less the part of your current plan you have already paid for and not used yet. The upgrade only happens once that payment goes through.</p>
          <ul>
            <li><strong>Credits after a weekly upgrade.</strong> For the rest of the current week, your Allowance becomes your old Allowance plus the extra credits of the new plan in proportion to the time left in the week (never more than the new plan’s full weekly Allowance), because that is what the payment covered. From your next week you get the new plan’s full Allowance.</li>
            <li><strong>Credits after a yearly upgrade.</strong> On a yearly plan, you get the new plan’s weekly Allowance from the change.</li>
          </ul>
          <LegalH3>Switching from weekly to yearly</LegalH3>
          <p>Switching from weekly to yearly billing starts a new yearly Billing Period straight away. The unused part of your current week is counted towards the first yearly payment, and your credits then reset every 7 days from the start of the new yearly period.</p>
          <LegalH3>Downgrading</LegalH3>
          <p>Downgrading (to a plan that costs less, or from yearly to weekly billing) takes effect at the end of the Billing Period you have already paid for. Until then you keep your current plan and its credits; from then on you are charged the new price. Nothing is refunded or credited for the change.</p>
          <LegalH3>Booked changes, trials and unpaid balances</LegalH3>
          <ul>
            <li>If you have a downgrade booked for the end of your period and then choose another switch, the booked change is canceled first. We ask you to confirm before that happens.</li>
            <li>Switching during a free trial ends the trial, and the new plan is charged then.</li>
            <li>You can’t switch while a payment is still owed. We send you to the billing portal to pay it first.</li>
            <li>If you hold a plan we granted you without payment (<See id="promotions" />) and buy a higher plan, the purchase starts a new paid subscription.</li>
          </ul>
        </Section>

        <Section id="credits">
          <LegalSummary>One credit makes one reel or one edit. Weekly credits reset and don’t roll over; top-up credits don’t expire while you have an account. Credits have no cash value.</LegalSummary>
          <LegalH3>How credits work</LegalH3>
          <ul>
            <li>One credit makes one reel, and one edit of a reel uses one credit. When a document is planned, we reserve one credit for each planned reel. If you don’t have enough, we make as many reels as your credits cover, and the rest stay locked until you unlock them with more credits.</li>
            <li>Credits are spent from your current weekly Allowance first and then from your top-up credits. On the free plan, top-up credits are spent before Free Reels.</li>
            <li>If a reel fails to generate for good, or an edit fails, its credit is returned automatically. That is a credit, not a refund. If you stop a document, the credits for the reels you stopped stay spent, and you can resume those reels with Retry at no extra charge.</li>
          </ul>
          <LegalH3>Weekly allowance</LegalH3>
          <p>Your weekly Allowance resets at the start of each weekly Billing Period, or every 7 days from the start of your billing year on a yearly plan. Unused Allowance doesn’t carry over. During the free trial the Allowance is the trial’s reel limit, shown in the app.</p>
          <LegalH3>Top-ups</LegalH3>
          <p>Top-ups are one-time packs of reel credits, in the sizes and at the prices shown in the app and on our <Link href="/pricing">Pricing page</Link>, which can be added to any account, including free accounts. Top-up credits don’t expire while your account exists, are used after your weekly Allowance, and aren’t refundable (<See id="refunds" />). They can’t be moved to another account, and they are lost if you delete your account or it is closed for breaking these Terms. If a top-up payment is refunded or disputed, its credits are taken back off your balance: the whole pack for a dispute, and for a partial refund the same share of the pack, rounded up (<See id="chargebacks" />).</p>
          <LegalH3>First-payment bonus</LegalH3>
          <p>The first time a payment for a paid plan goes through on your account (a free trial turning into a paid plan, or buying a plan), we add bonus credits worth the amount shown on the offer (currently $50, counted at the price of our smallest top-up pack) to your account as top-up credits. The bonus is given once per account, follows the rules for top-up credits above, has no cash value, and may be taken back if that payment is refunded or disputed.</p>
          <LegalH3>What credits are, legally</LegalH3>
          <p>Credits are a limited, revocable license to use part of the Service. They have no cash value, are not money, deposits, stored value, securities or property, earn no interest, and can’t be sold, transferred, gifted, exchanged or redeemed for cash or anything else, except as the Law requires. We may correct any credit balance that is wrong because of an error, a reversed payment or a breach of these Terms. To the extent the Law allows, unused credits are not subject to unclaimed property or escheat rules.</p>
        </Section>

        <Section id="billing">
          <LegalSummary>Stripe handles payments; we never see your card number. If a renewal fails, paid features stop until it is paid.</LegalSummary>
          <LegalH3>Payment processing</LegalH3>
          <p>Payments are processed by Stripe on Stripe’s secure checkout pages. We never see or store your full card number. By paying, you also agree to any terms Stripe presents to you. You must use a payment method you are authorized to use and give accurate billing information, and you authorize us (through Stripe) to charge it for all amounts due, including renewals, upgrades and taxes. Prices are charged in US dollars; your bank may apply its own currency conversion or foreign transaction fees, which are your responsibility.</p>
          <LegalH3>The billing portal</LegalH3>
          <p>From your profile, “Manage subscription” (or “Billing and receipts” if you have no active subscription) opens the Stripe billing portal, where you can cancel, update your payment method, update your billing email, address and tax ID, and see your invoices and receipts.</p>
          <LegalH3>Failed payments</LegalH3>
          <p>If a renewal payment fails, your paid features stop straight away, until it is paid. Stripe may retry the payment, and you can update your card in the billing portal; your plan comes back as soon as the payment goes through. If it still can’t be collected, your subscription ends, and you remain responsible for any amount owed. While a payment is owed, choosing a plan sends you to the billing portal to pay it rather than starting a second subscription.</p>
          <LegalH3>Billing errors</LegalH3>
          <p>If we make an obvious mistake in a price or a charge, we may correct it, cancel the order or charge the correct amount, after telling you. If we charge you more than the price shown because of our own billing error (for example, twice for the same thing), we will correct that charge. This is the only case where money goes back, apart from what the Law requires (<See id="refunds" />). To the extent the Law allows, you must tell us about a suspected billing error within 60 days of the charge, at <Mail to={CONTACT} />, so we can look into it.</p>
          <LegalH3>Amounts you owe</LegalH3>
          <p>You are responsible for all charges incurred under your account. If an amount you owe is not paid, we may suspend paid features, end your subscription, and take reasonable steps to recover it, as the Law allows.</p>
        </Section>

        <Section id="refunds">
          <LegalSummary>All payments are final. We don’t give refunds or credits, except where the law requires or to fix our own billing mistake.</LegalSummary>
          <p><strong>No refunds. All payments are final and non-refundable.</strong> We do not give refunds, partial refunds, credits or exchanges, for any reason, unless the Law where you live requires us to. This covers every payment on Unspool, including:</p>
          <ul>
            <li><strong>Subscriptions.</strong> Weekly and yearly plans, including the current period after you cancel, unused weeks, partial periods, renewals you forgot to cancel, and periods in which you didn’t use the Service. Canceling only stops future charges.</li>
            <li><strong>Top-ups and credits.</strong> Used or unused. Credits have no cash value and can’t be exchanged for money. A reel that fails to generate gives its <em>credit</em> back automatically; that is a credit, not a refund.</li>
            <li><strong>Free trials that convert.</strong> If you don’t cancel before the trial ends, the first charge is final.</li>
            <li><strong>Dissatisfaction with output.</strong> Reels you don’t like, that contain mistakes, that were blocked by the content rules, or that don’t cover your whole document. You can see a free reel before paying, and AI output is never guaranteed (<See id="ai-output" />).</li>
            <li><strong>Plan changes, account deletion and account closure.</strong> Downgrading (which takes effect at the end of the period you have paid for), deleting your account, or having it suspended or closed for breaking these Terms doesn’t entitle you to a refund or a credit.</li>
            <li><strong>Limits and changes to the Service.</strong> Hitting a daily, network or fair-use limit; uploads paused under the content rules; changes to features, limits, models, voices, formats or prices; temporary outages; or the Service shutting down.</li>
          </ul>
          <p>By completing a purchase you ask us to start delivering it straight away, and you agree that any right to cancel and get your money back that would otherwise apply ends once delivery begins, to the extent the Law allows.</p>
          <p>The only exceptions are a refund the Law requires and correcting our own billing error (see “Billing errors” in <See id="billing" />). Nothing in these Terms takes away a right you have under the consumer law that applies to you and can’t be waived (for example, certain statutory rights of consumers in the European Union or the United Kingdom). If such a right applies, we will honor it to the extent the Law requires and no further. To make a claim under such a right, email <Mail to={CONTACT} /> from the address on your account with the date of the charge.</p>
          <p>If we do give money back for any reason (including under the Law), what that payment bought ends: a refunded subscription payment ends the subscription at once, and refunded top-up credits are removed, as described in <See id="chargebacks" />.</p>
        </Section>

        <Section id="chargebacks">
          <LegalSummary>Contact us before disputing a charge. A refunded or disputed payment ends what it paid for straight away, and abusing chargebacks can get an account closed.</LegalSummary>
          <p>If you think a charge is wrong, please contact us at <Mail to={CONTACT} /> before disputing it with your bank or card issuer; we can usually explain or fix a charge quickly.</p>
          <ul>
            <li><strong>What a reversed payment does.</strong> If a payment is refunded (for any reason) or disputed through your bank or card issuer (a “chargeback”), what it paid for stops straight away: a subscription payment ends the subscription at once and your account returns to the free plan, and a top-up’s credits are removed from your balance (the whole pack for a dispute, and the refunded share, rounded up, for a partial refund). This happens automatically and is not reversed if the dispute is later withdrawn or decided in your favor, although you can subscribe or buy again.</li>
            <li><strong>Suspension and evidence.</strong> While a dispute is open we may suspend your account, including access to credits and paid features. We may give the payment processor information about your account and your use of the Service to respond to the dispute, such as when you accepted these Terms, your purchases, your sign-ins and the reels you made and watched.</li>
            <li><strong>Recovery.</strong> If a dispute is resolved in our favor, you remain responsible for the amount, and we may recover it as the Law allows.</li>
            <li><strong>Abuse.</strong> Filing chargebacks for charges that you authorized, or that are final under these Terms, is a breach of these Terms and may lead to your account being closed and any remaining credits being forfeited (<See id="termination" />).</li>
          </ul>
        </Section>

        <Section id="promotions">
          <LegalSummary>Discounts, codes and plans we grant follow their own stated conditions, have no cash value and can be withdrawn. Arriving through a Share Link doesn’t earn anyone rewards.</LegalSummary>
          <ul>
            <li><strong>Discounts and sales.</strong> We may run time-limited offers, such as a discount on a new subscription’s first month or first year. Each offer applies only as described where it is shown and at checkout (for example, only to new subscriptions, only to the first Billing Period, or only until a stated date and time), and after the promotional period ends the regular price applies automatically until you cancel.</li>
            <li><strong>Promo codes.</strong> We may offer promotion codes at checkout for subscriptions. Unless the offer says otherwise, a code: can only be used once per account; has no cash value; can’t be sold, transferred or combined with other offers or discounts (including the free trial); applies only for the period stated; and may expire or be withdrawn at any time.</li>
            <li><strong>Referrals.</strong> We may record that a new user arrived through someone’s Share Link. Unless we announce a specific referral program with its own terms, this does not earn anyone credits, money or other rewards.</li>
            <li><strong>Plans and credits we grant.</strong> We may, at our discretion, give an account a plan, credits or other benefits without payment (for example, for support, testing, partnerships or as a goodwill gesture). Unless we agree otherwise in writing, anything we grant this way has no cash value, can be changed or withdrawn at any time, and does not create a right to keep it or to get it again.</li>
            <li><strong>Misuse.</strong> We may void any trial, code, credit, plan or discount obtained by fraud, by mistake, by creating multiple accounts, or in breach of these Terms, and may charge for any benefit obtained that way.</li>
          </ul>
        </Section>

        <Section id="taxes">
          <LegalSummary>Prices are in US dollars. Taxes may be added at checkout based on the billing details you give.</LegalSummary>
          <p>Prices are stated in US dollars. Depending on where you live, sales tax, VAT, GST or similar taxes may apply to your purchase. Where we or our payment processor are required to collect such taxes, they will be shown at checkout before you pay, based on the billing information you give, which must be accurate. You can add or update your billing address and tax ID in the billing portal. You are responsible for any other taxes, duties or fees (such as bank charges) that apply to you. If a tax authority later decides that tax should have been charged on a purchase because the billing information you gave was wrong, you agree to pay it.</p>
        </Section>

        <Section id="examples">
          <LegalSummary>These examples show how the billing and credit rules work in real situations. They use made-up round numbers, not our actual prices or allowances; Stripe works out exact amounts and shows them before you confirm.</LegalSummary>
          <p>The examples below are illustrations of the rules in <See id="free-plan" /> to <See id="taxes" />. To keep the arithmetic simple they use made-up round numbers (a weekly Plus plan at $4 with 10 credits, a weekly Pro plan at $8 with 30 credits, a yearly Plus plan at $150, and top-ups of 20 credits for $6 and 50 credits for $12), not our actual prices or allowances, which are on our Pricing page. They leave out tax and round amounts to the nearest cent or credit. Stripe calculates the exact amount for any change based on the precise time left in your Billing Period and shows it to you before you confirm. If an example ever seems to differ from the rules, the rules apply.</p>
          <LegalH3>1. Upgrading part way through a week</LegalH3>
          <p>You are on weekly Plus ($4 a week, 10 credits a week). With 3 of your 7 days left, you upgrade to Pro ($8 a week, 30 credits a week). You pay the difference for the 3 days left straight away: about ($8 − $4) × 3/7 = $1.71. Once that payment goes through, you are on Pro, and your Allowance for the rest of this week becomes 10 + (30 − 10) × 3/7 = about 19 credits, including any you already used this week. From your next renewal you pay $8 a week and get 30 credits a week.</p>
          <LegalH3>2. Switching from weekly to yearly</LegalH3>
          <p>You are on weekly Plus with 4 days of your current week left, and you switch to yearly Plus ($150 a year). A new yearly Billing Period starts straight away. The unused 4 days of your week, about $4 × 4/7 = $2.29, are counted towards the first yearly payment, so you pay about $147.71 now. Your 10 weekly credits then reset every 7 days from today, and the plan renews in a year unless you cancel.</p>
          <LegalH3>3. Downgrading at the end of the period</LegalH3>
          <p>You are on weekly Pro and choose Plus on day 2 of your week. Nothing changes until your week ends: you keep Pro and its 30 credits for the rest of the week. At your next renewal you are charged $4 instead of $8 and get 10 credits a week. You get no refund or credit for the switch. If you change your mind before the week ends and choose another plan, we ask you to confirm that the booked downgrade should be canceled.</p>
          <LegalH3>4. A renewal that fails</LegalH3>
          <p>Your card expires and your weekly renewal fails. Your paid features stop straight away, and your account works like a free account in the meantime; reels you already have stay available. Stripe may retry the payment. Two days later you update your card in the billing portal, the payment goes through, and your plan comes back, with that week’s Allowance, for the rest of the Billing Period. If you had never paid, the subscription would have ended, and you would still owe the amount that failed.</p>
          <LegalH3>5. A refunded or disputed payment</LegalH3>
          <p>You dispute your latest Pro payment with your bank instead of contacting us. As soon as Stripe tells us about the dispute, your subscription is canceled and your account returns to the free plan, even if the dispute is later withdrawn. Separately, you bought the 50-credit top-up for $12: if that payment is disputed, all 50 credits are removed from your balance; if instead we refunded $5 of it because the Law required us to, about 21 credits would be removed (the refunded share of 50, rounded up).</p>
          <LegalH3>6. Buying a top-up on the free plan</LegalH3>
          <p>You have a free account and have used your free document. You buy the 20-credit top-up for $6 and upload a new document, which skips the free queue. The planner decides it needs 8 reels, so 8 credits are reserved and all 8 reels are made, leaving 12 credits, which don’t expire while you keep your account. If one of the reels fails for good, its credit is returned. If you later delete your account, the remaining credits are lost and not refunded.</p>
          <LegalH3>7. Not enough credits for a whole document</LegalH3>
          <p>You are on weekly Plus with 6 credits left this week and no top-ups, and you upload a document that the planner splits into 10 reels. Reels 1 to 6 are made with your 6 credits, and reels 7 to 10 stay locked, with their titles and hooks visible. When your Allowance resets next week, or if you buy a top-up, you can unlock the remaining 4.</p>
          <LegalH3>8. A trial that ends early because the card was used before</LegalH3>
          <p>You start the free trial with a card that someone already used for a trial on another account. When Stripe tells us about the trial, the card check finds the earlier trial, so the trial ends at once and the first week of the plan it becomes is charged straight away, at the weekly price shown at checkout. If that charge goes through, you are on that paid weekly plan, which renews every week until you cancel. If it fails, you get no paid access.</p>
          <LegalH3>9. Canceling a trial in time</LegalH3>
          <p>You start a one-day free trial at 9:00 AM on a Monday and decide that afternoon that you don’t want to continue. You open Manage subscription from your profile and cancel in the billing portal. You keep the trial’s features (within its limits) until it ends at 9:00 AM on Tuesday, and you are not charged. Reels made during the trial stay available afterwards.</p>
          <LegalH3>10. A day on the free plan</LegalH3>
          <p>You create a free account in the evening and upload your notes. Reel 1 is made as a Free Reel. Say the free plan gives 3 Free Reels a day, a few minutes apart (the real numbers are shown in the app). A few minutes later you can unlock reel 2, and a few minutes after that, reel 3. That uses your Free Reels for the day, so reel 4 stays locked until midnight US Eastern Time, when your Free Reels reset. You upload a second document the same evening: as it isn’t your free document, it joins the queue and waits for your next Free Reel; after midnight the Studio shows it with a Ready button, and its first reel is made when you tap Ready, using one of the new day’s Free Reels.</p>
          <LegalH3>11. Canceling a yearly plan</LegalH3>
          <p>You paid for yearly Pro in March and cancel in the billing portal in July. Your plan stays active, with its weekly credits, until the end of your billing year next March, and then it does not renew. You are not refunded for the months between July and March. If you deleted your account in July instead, the subscription would end at once, also without a refund.</p>
        </Section>

        <Section id="intellectual-property">
          <LegalSummary>Unspool’s software, designs, music and brand belong to us. You may use the Service for your own study and use your reels for non-commercial purposes, but not sell them or use our brand.</LegalSummary>
          <LegalH3>What belongs to us</LegalH3>
          <p>Apart from Your Content, the Service and everything in it belongs to Unspool or our licensors: the software, source code, prompts and model instructions, design, layouts, reel formats, templates, animations, 3D models and characters, diagrams, illustration style, music, sample and demo reels, study guides and other pages, advertisements, the Unspool name, logo and other brand features, and our website text. These are protected by copyright, trademark, trade secret and other intellectual property laws.</p>
          <LegalH3>Your license to use Unspool</LegalH3>
          <p>Subject to these Terms, we give you a personal, limited, non-exclusive, non-transferable, non-sublicensable and revocable permission to access and use the Service for its intended purpose: your own personal, non-commercial study, or, for a Team, your organization’s internal training. This permission ends automatically if you break these Terms or your access ends.</p>
          <LegalH3>Using your reels</LegalH3>
          <p>You may use reels generated from your own documents for your own personal study or internal purposes, share them through Share Links, and post a downloaded copy on your own non-commercial social media accounts, as long as doing so doesn’t break these Terms or anyone else’s rights, you keep any watermark and attribution, and you don’t suggest that we sponsor or endorse you. You may not use reels commercially (for example, selling them, using them in paid courses, paid tutoring or advertising, or putting them behind a paywall), or use our name, logo or branding, without our prior written permission.</p>
          <LegalH3>Trademarks</LegalH3>
          <p>“Unspool”, our logo and our other brand features are our trademarks. You may not use them, or anything confusingly similar (including in a domain name, app name, social media handle or advertising keyword), without our prior written permission, except to refer to the Service accurately. Other names and marks that appear in the Service belong to their owners.</p>
          <LegalH3>Reservation of rights</LegalH3>
          <p>We reserve all rights not expressly granted to you in these Terms. No license or right is granted by implication, estoppel or otherwise. Some parts of the Service may include open-source software, which is governed by its own license to the extent that license requires.</p>
        </Section>

        <Section id="feedback">
          <LegalSummary>If you send us ideas or suggestions, we can use them freely without paying you.</LegalSummary>
          <p>We are glad to hear from you. If you send us feedback, ideas, suggestions, bug reports or other comments about the Service (“Feedback”), you grant us a perpetual, irrevocable, worldwide, royalty-free, fully paid, transferable and sublicensable license to use, copy, modify, publish and otherwise exploit that Feedback for any purpose, without paying you, crediting you or owing you anything, and without any obligation to keep it confidential or to act on it. To the extent the Law allows, you waive any moral rights in Feedback. Feedback does not include Your Content: sending us a document as part of a support request does not give us any rights in it beyond those in <See id="your-content" />.</p>
        </Section>

        <Section id="copyright">
          <LegalSummary>If something on Unspool infringes your copyright, send us a notice with the details listed here; if your material was removed by mistake, you can send a counter-notice. Repeat infringers lose their accounts.</LegalSummary>
          <p>We respect intellectual property rights and expect our users to do the same. Uploaded documents are private, and reels are only visible to others through Share Links their owner chose to create or through Teams. Even so, we act on valid complaints about material processed or shared through Unspool.</p>
          <LegalH3>Sending a copyright notice</LegalH3>
          <p>If you believe material on Unspool infringes your copyright, send a written notice by email to <Mail to={CONTACT} /> with the subject line “Copyright notice”. That address is where we receive copyright notices and counter-notices. Under the US Digital Millennium Copyright Act (17 U.S.C. § 512), your notice must include:</p>
          <ul>
            <li>your physical or electronic signature, as the copyright owner or a person authorized to act for the owner;</li>
            <li>a description of the copyrighted work you say is infringed (or, for several works, a representative list);</li>
            <li>a description of the material you say is infringing and information reasonably sufficient for us to find it, such as the Share Link address;</li>
            <li>your name, postal address, telephone number and email address;</li>
            <li>a statement that you believe in good faith that the use of the material is not authorized by the copyright owner, its agent or the law; and</li>
            <li>a statement that the information in your notice is accurate and, under penalty of perjury, that you are the owner or authorized to act for the owner.</li>
          </ul>
          <p>We may remove or disable the material, notify the user who uploaded or shared it (including by passing on a copy of your notice), and take the other steps described here. Incomplete notices may not be acted on.</p>
          <LegalH3>Sending a counter-notice</LegalH3>
          <p>If your material was removed or disabled and you believe that was a mistake or a misidentification, you can send a counter-notice by email to <Mail to={CONTACT} /> with the subject line “Counter-notice”. It must include: your physical or electronic signature; identification of the material that was removed and where it appeared before; a statement under penalty of perjury that you have a good-faith belief that the material was removed or disabled as a result of a mistake or misidentification; your name, address and telephone number; and a statement that you consent to the jurisdiction of the federal district court for the judicial district where your address is (or, if your address is outside the United States, any judicial district in which we may be found), and that you will accept service of process from the person who sent the original notice or their agent. If we receive a valid counter-notice, we may send a copy to the person who sent the original notice and restore the material in 10 to 14 business days, unless they tell us that they have filed a court action to stop the infringement.</p>
          <LegalH3>A template you can use</LegalH3>
          <p>You can copy this template into your email or letter and fill in the parts in square brackets:</p>
          <div className="my-4 rounded-[14px] border border-line px-4 py-3 text-[14px] leading-[1.7]">
            <p><strong>Subject: Copyright notice</strong></p>
            <p>To Unspool’s designated copyright agent:</p>
            <p>1. The copyrighted work I believe is being infringed is: [title and description of the work, and where it is published or a link to it].</p>
            <p>2. The material I believe infringes it is at: [the Share Link address, for example unspool.cc/r/…, and a description of the infringing part].</p>
            <p>3. My contact details are: [full name, postal address, telephone number, email address].</p>
            <p>4. I have a good-faith belief that use of the material in the manner complained of is not authorized by the copyright owner, its agent or the law.</p>
            <p>5. The information in this notice is accurate, and under penalty of perjury, I am the owner, or authorized to act on behalf of the owner, of an exclusive right that is allegedly infringed.</p>
            <p>Signed: [your physical or electronic signature]. Date: [date].</p>
          </div>
          <p>And this one for a counter-notice:</p>
          <div className="my-4 rounded-[14px] border border-line px-4 py-3 text-[14px] leading-[1.7]">
            <p><strong>Subject: Counter-notice</strong></p>
            <p>To Unspool’s designated copyright agent:</p>
            <p>1. The material that was removed or disabled is: [description], which appeared at: [the Share Link address or other location before it was removed].</p>
            <p>2. I swear, under penalty of perjury, that I have a good-faith belief that the material was removed or disabled as a result of a mistake or misidentification of the material to be removed or disabled.</p>
            <p>3. My name, address and telephone number are: [full name, postal address, telephone number], and my email address is: [the email address on your Unspool account].</p>
            <p>4. I consent to the jurisdiction of the Federal District Court for the judicial district in which my address is located (or, if my address is outside the United States, any judicial district in which Unspool may be found), and I will accept service of process from the person who provided the original notice or an agent of that person.</p>
            <p>Signed: [your physical or electronic signature]. Date: [date].</p>
          </div>
          <LegalH3>False notices</LegalH3>
          <p>Under 17 U.S.C. § 512(f), anyone who knowingly and materially misrepresents that material is infringing, or that it was removed by mistake, can be liable for damages, including costs and legal fees. If you are not sure whether something infringes your rights, consider getting legal advice before you send a notice.</p>
          <LegalH3>Repeat infringers</LegalH3>
          <p>It is our policy to disable or terminate, in appropriate circumstances and at our discretion, the accounts of users who repeatedly infringe or are repeatedly charged with infringing copyright or other intellectual property rights.</p>
          <LegalH3>Other complaints</LegalH3>
          <p>If you are outside the United States, or your complaint is about a trademark, privacy, defamation or another right, email <Mail to={CONTACT} /> with the details and the Share Link if you have one. We will review it under the Law that applies and these Terms. This includes privacy complaints about personal information in a shared reel.</p>
        </Section>

        <Section id="third-parties">
          <LegalSummary>We rely on other companies, such as our hosting, AI and payment providers, and Google if you sign in with it. Their own terms apply to you when you use their services, and we aren’t responsible for them.</LegalSummary>
          <p>Unspool relies on other companies to work, including providers of hosting and servers; accounts, sign-in, database and file storage; AI models (to check content, read scanned documents and photos, research topics and write reel scripts); text-to-speech voiceovers and caption timing; AI illustrations; and email; as well as Stripe (payments, subscriptions, receipts and the billing portal), Google (sign-in, if you choose it) and the push services run by browser makers if you turn on notifications. We may change providers at any time. The list of providers, and what each one does with your information, is in our <Link href="/privacy#sharing">Privacy Policy</Link>.</p>
          <ul>
            <li><strong>Their terms apply.</strong> Your use of a third-party service, such as signing in with Google or paying on Stripe’s pages, is also governed by that company’s own terms and privacy policy, which we do not control.</li>
            <li><strong>We are not responsible for them.</strong> To the extent the Law allows, we are not responsible or liable for third-party services, websites or content that we don’t control, including their availability, accuracy, security, performance, data practices or any loss they cause, even if we link to them or rely on them to provide the Service.</li>
            <li><strong>Your own device.</strong> Some features depend on your own device, browser, operating system and internet connection (for example, the built-in voice used when a generated voiceover isn’t available, and push notifications). We are not responsible for problems they cause.</li>
            <li><strong>Links.</strong> The Service may contain links to other websites, including our social media pages. We don’t endorse and aren’t responsible for them.</li>
            <li><strong>Changes to providers.</strong> We may change, add or remove providers at any time, and the reels made after a change may look or sound different.</li>
          </ul>
        </Section>

        <Section id="beta">
          <LegalSummary>New and experimental features may be unfinished, may change or disappear, and come with no promises.</LegalSummary>
          <p>We sometimes release features labeled as new, early access, beta, preview, lab or experimental, or make them available to some users before others (Ultra subscribers may get early access). These features:</p>
          <ul>
            <li>may be incomplete, contain errors, have lower reliability or accuracy than the rest of the Service, or be subject to extra limits;</li>
            <li>may change, be paused or be withdrawn at any time, with or without notice, and may never become generally available;</li>
            <li>are provided entirely “as is” and “as available”, without any warranty or service commitment, and, to the extent the Law allows, without any liability on our part; and</li>
            <li>may be subject to additional terms we show you.</li>
          </ul>
          <p>Please don’t rely on them for anything important. If we ask you to keep a feature confidential before it is released, please do. Feedback on them is welcome and covered by <See id="feedback" />.</p>
        </Section>

        <Section id="availability">
          <LegalSummary>We don’t promise Unspool will always be available or stay the same. We may change or stop features, limits and prices, with notice where these Terms say so. Keep your own copies of your files.</LegalSummary>
          <LegalH3>No uptime promise</LegalH3>
          <p>We work hard to keep Unspool running smoothly, but we can’t promise that it will always be available, uninterrupted, timely, secure, fast or error-free, and we don’t offer a service-level agreement or any uptime commitment. The Service may be interrupted or slowed for maintenance, updates, provider outages, high demand, security incidents, events outside our control or any other reason. We don’t promise that the Service will be available in every country or on every device or browser.</p>
          <LegalH3>Changes we may make</LegalH3>
          <p>Unspool is a young product and will change. We may, at any time and at our discretion, add, change, suspend or remove features, file types, formats, AI models, voices, music, providers, limits, credit amounts, plans, tiers and prices, and the reels generated after a change may look or sound different from earlier ones. Price changes for an existing subscription apply only from your next Billing Period after we give notice (<See id="auto-renewal" />). If we make a change that significantly reduces what you get from a subscription you have already paid for, we will let you know, and you can cancel to stop future charges.</p>
          <LegalH3>If we stop offering Unspool</LegalH3>
          <p>We may discontinue the Service, or any part of it, at any time. If we decide to shut down the Service, we will try to give you at least 30 days’ notice so you can save anything you want to keep, and we will stop future subscription charges. Shutting down doesn’t entitle you to a refund (<See id="refunds" />), except where the Law requires.</p>
          <LegalH3>Not a storage service</LegalH3>
          <p>Unspool is not a backup or storage service. Keep your own copies of your original documents; we may delete content as described in our Privacy Policy, and generation results are not guaranteed. Links to your audio and video are temporary for security: in the app they expire after about an hour and are renewed when you open the app, and on shared pages they expire about 20 minutes after the page is opened. Don’t rely on them as permanent links.</p>
        </Section>

        <Section id="security">
          <LegalSummary>We protect the Service with reasonable measures but can’t guarantee perfect security. Report vulnerabilities to us; good-faith research within the rules here is welcome.</LegalSummary>
          <p>We use reasonable measures to protect the Service and your content, described in the <Link href="/privacy#security">Privacy Policy</Link>. You must not interfere with them. No service can be made completely secure, and we can’t guarantee that unauthorized access, loss or misuse will never happen.</p>
          <LegalH3>Reporting a vulnerability</LegalH3>
          <p>If you find a security vulnerability, please report it to <Mail to={CONTACT} /> with enough detail for us to reproduce it, and give us a reasonable time to fix it before telling anyone else.</p>
          <LegalH3>Safe harbor for good-faith research</LegalH3>
          <p>We won’t pursue legal action against good-faith security research that: only uses your own accounts and test data; doesn’t access, change, keep or delete other people’s data; doesn’t degrade the Service (no denial-of-service, load testing, spam or social engineering, and nothing that runs up our AI or payment costs); stops and reports as soon as you find a vulnerability; and isn’t used to obtain money, credits or other benefits, or as leverage. This doesn’t authorize testing of our providers’ systems, which have their own rules, and it doesn’t override <See id="acceptable-use" /> for anything outside these limits.</p>
        </Section>

        <Section id="legal-requests">
          <LegalSummary>We may share information when the law or a valid legal process requires it, or to protect people and the Service, and we tell you first where we can.</LegalSummary>
          <p>We may access, preserve and disclose information about you and your account, including Your Content, if we believe in good faith that it is reasonably necessary to: comply with the Law or a valid legal process (such as a subpoena, court order or warrant); respond to a request from a government authority that we are legally required or permitted to answer; enforce these Terms or investigate a possible breach of them; detect, prevent or address fraud, abuse, security or technical issues; or protect the rights, property or safety of Unspool, our users or the public. We review legal requests before we respond to them.</p>
          <p>Where the Law allows and it is reasonable, we will try to tell you about a request for your information before we disclose it, so that you can object. We may not do so where we are prohibited from telling you, where it would create a risk of harm, or in an emergency. We cooperate with law enforcement in investigating illegal content and activity, and we report material such as child sexual abuse material to the authorities where the Law requires.</p>
        </Section>

        <Section id="termination">
          <LegalSummary>We can suspend or close accounts, uploads, links or teams that break these Terms or create risk. If we close an account for a breach, its credits and plan time are lost.</LegalSummary>
          <LegalH3>When we may act</LegalH3>
          <p>We may suspend, limit or terminate your access to the Service or any part of it, or any account, upload, document, reel, Share Link or Team, at any time, with or without notice, if we reasonably believe that:</p>
          <ul>
            <li>you have broken these Terms (including the content rules, prohibited uses or academic integrity rules) or any additional terms;</li>
            <li>your account or a related account is involved in suspected abuse, fraud, unauthorized payment, chargeback abuse, creating multiple accounts to get free benefits, or getting around a limit or suspension;</li>
            <li>your use creates a legal, security, reputational or financial risk for us, our providers, other users or anyone else, or could cause a provider to restrict our service;</li>
            <li>your account has been compromised;</li>
            <li>we are required to by the Law, a court or a regulator; or</li>
            <li>it is necessary to protect the Service, its users or the public.</li>
          </ul>
          <LegalH3>What we may do</LegalH3>
          <p>Depending on the situation, we may: warn you; suspend or limit uploads, sharing, editing, teams, purchases or other features; disable Share Links; remove content; withhold, remove or freeze credits; refuse to process documents; end your subscription; or close your account. Where it is reasonable and lawful to do so, we will tell you why and give you a chance to respond, but we don’t have to do so before acting where we think there is a risk of harm, fraud or legal liability, or where the Law prevents us.</p>
          <LegalH3>What happens to your credits and plan</LegalH3>
          <p><strong>If we suspend or close your account for a breach of these Terms, any credits, top-up credits and remaining subscription time are forfeited, and you are not entitled to a refund or a credit (<See id="refunds" />).</strong> If we close an account for a reason other than your breach, we will stop future subscription charges, and any refund will be only what the Law requires.</p>
          <LegalH3>What happens to your content</LegalH3>
          <p>When we close an account, we may delete its documents, reels, Share Links, Teams and other content, as described in <See id="leaving" /> and the Privacy Policy, except for information we keep as described there. If we suspend an account, its content may stay stored but unavailable during the suspension. You may not create a new account, or use another person’s account, to get around a suspension or termination.</p>
          <LegalH3>Inactive free accounts</LegalH3>
          <p>We may delete free accounts that have not been signed into for 24 months, after emailing the address on the account at least 30 days in advance. Accounts with an active subscription or unused top-up credits are not deleted for inactivity.</p>
          <LegalH3>No liability for suspension or termination</LegalH3>
          <p>To the extent the Law allows, we are not liable to you or anyone else for suspending or terminating access, removing content or ending a subscription in line with these Terms.</p>
        </Section>

        <Section id="leaving">
          <LegalSummary>You can delete documents and your whole account at any time. Deletion is permanent and forfeits credits. Cancel any subscription or trial first: deleting doesn’t cancel it, and you can’t delete the account while one is active; a few records are kept as the Privacy Policy explains.</LegalSummary>
          <LegalH3>Deleting documents</LegalH3>
          <p>You can delete any document from your library at any time. Deleting a document permanently deletes its original file, extracted text, reels, scripts, voiceover audio, videos, any downloaded copies we made, its Share Links, its place on any Team’s training list and the progress recorded for it. It does not give back a free document or an upload you used.</p>
          <LegalH3>Deleting your account</LegalH3>
          <p>You can delete your whole account from Manage account, by choosing “Delete account” and typing DELETE (you may need to sign in again first). Deleting your account:</p>
          <ul>
            <li>can only be done once no subscription or trial is active: cancel it first in “Manage subscription” (a subscription set to end at the end of its period counts as canceled, and still runs to that date with no refund for the rest of it);</li>
            <li>permanently deletes your documents, files, reels and Share Links, the Teams you created, your Team memberships and progress, and your push-notification subscriptions;</li>
            <li>forfeits any remaining credits, including top-up credits;</li>
            <li>deletes your login and profile; and</li>
            <li>removes your email address, account ID and IP address from our visit log.</li>
          </ul>
          <p>This can’t be undone. Some records are kept after deletion, without the link to your login, for example purchase records we keep for accounting and tax, records that stop the free plan and the free trial from being claimed again, and a list of addresses that have unsubscribed from our emails. Stripe keeps its own records of your payments. The Privacy Policy lists exactly what is kept and for how long.</p>
          <LegalH3>What happens, and when</LegalH3>
          <p>This timeline shows what happens to your information after you delete your account, or after we close it (the Privacy Policy has the full details):</p>
          <LegalTable
            head={["When", "What happens"]}
            rows={[
              ["Straight away", "Any subscription is canceled. Your documents, uploaded files, extracted text, reels, audio, videos, Share Links, Teams you created, Team memberships, progress, push-notification subscriptions, reel style, login and profile are deleted. Your email address, account ID and IP address are removed from the visit log, and your usage records are unlinked from your account. Credits are forfeited."],
              ["Within about a day", "Our daily clean-up removes any stray file left behind by a deletion that was interrupted part way."],
              ["Within 3 days", "Unlinked usage records (such as upload and retry records) are deleted by the daily clean-up."],
              ["Within about 31 days", "Records of uploads blocked by the content rules are deleted."],
              ["Within 90 days", "The remaining rows of the visit log from your visits, already stripped of your email, account ID and IP address, are deleted."],
              ["Kept longer", "Purchase records (for accounting and tax), the record that a card or account used a free trial, the credit ledger, the list of addresses that unsubscribed from our emails, and records of actions taken on your account by the site’s operator are kept as described in the Privacy Policy, without your login. Stripe keeps its own records."],
              ["Backups", "Copies may remain in our providers’ backups and logs for a limited time until they are overwritten in the normal cycle."],
            ]}
          />
          <LegalH3>Previews and signing out</LegalH3>
          <p>Signed-out previews that were never attached to an account are deleted automatically after {LIMITS.anonymousRetentionDays} days. Signing out does not delete anything from your account.</p>
          <LegalH3>What survives</LegalH3>
          <p>When your account ends, for any reason, the sections that by their nature should continue to apply do so, as set out under “Survival” in <See id="general" />, together with any amounts you owe.</p>
        </Section>

        <Section id="disclaimers">
          <LegalSummary>Unspool is provided as it is, without promises about accuracy, results or uptime, to the extent the law allows.</LegalSummary>
          <p><strong>TO THE FULLEST EXTENT PERMITTED BY LAW, THE SERVICE, ALL REELS, OUTPUT, SHARE LINKS, TEAMS AND ANY OTHER CONTENT OR FEATURES ARE PROVIDED “AS IS” AND “AS AVAILABLE”, WITH ALL FAULTS, AND WITHOUT WARRANTIES, REPRESENTATIONS OR CONDITIONS OF ANY KIND, WHETHER EXPRESS, IMPLIED OR STATUTORY.</strong></p>
          <p>That includes, to the fullest extent permitted by Law, any implied warranties or conditions of merchantability, satisfactory quality, fitness for a particular purpose, title, non-infringement, accuracy, completeness, reliability and quiet enjoyment, and any warranties arising from a course of dealing or usage of trade. In particular, we and our licensors and suppliers don’t warrant or promise that:</p>
          <ul>
            <li>reels or other Output will be accurate, complete, current, appropriate, inoffensive, unique or suitable for any purpose, or that they will correctly reflect your document or a topic;</li>
            <li>using Unspool will improve your grades, test or exam results, understanding, memory, study time or other results;</li>
            <li>the Service will meet your requirements or expectations, or work with your device, browser or other software;</li>
            <li>the Service will be uninterrupted, timely, secure, available at any particular time or place, or free of errors, bugs, viruses or other harmful components, or that defects will be corrected;</li>
            <li>content you store will be preserved, or that any data will not be lost or corrupted; or</li>
            <li>any third-party service will be available or work as expected.</li>
          </ul>
          <p>No advice or information, whether oral or written, that you get from us or through the Service creates any warranty not expressly stated in these Terms. You use the Service, and rely on any Output, at your own risk and discretion, and you are solely responsible for any damage to your device or loss of data that results.</p>
          <p>Some countries and states don’t allow certain warranties to be excluded, so some of these exclusions may not apply to you. If you are a Consumer, you may have legal rights that these Terms can’t take away, and nothing here affects them (<See id="consumers" />). Where a warranty can’t be excluded but can be limited, it is limited to the shortest period and narrowest scope the Law allows.</p>
        </Section>

        <Section id="liability">
          <LegalSummary>If something goes wrong, we aren’t liable for indirect losses, and our total liability is capped at the greater of what you paid us in the last 12 months and US$100, except where the law doesn’t allow such limits.</LegalSummary>
          <p>To the fullest extent permitted by Law:</p>
          <ul>
            <li><strong>NO INDIRECT DAMAGES.</strong> UNSPOOL AND ITS OWNERS, DIRECTORS, OFFICERS, EMPLOYEES, CONTRACTORS, AGENTS, LICENSORS AND SUPPLIERS (THE “UNSPOOL PARTIES”) WILL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY OR PUNITIVE DAMAGES, OR FOR ANY LOSS OF PROFITS, REVENUE, SAVINGS, BUSINESS, DATA, CONTENT, GOODWILL, REPUTATION, STUDY TIME, GRADES, ACADEMIC STANDING, ADMISSIONS, QUALIFICATIONS, EMPLOYMENT OR OPPORTUNITIES, OR FOR THE COST OF SUBSTITUTE SERVICES, ARISING OUT OF OR RELATED TO THESE TERMS OR THE SERVICE, WHETHER OR NOT WE WERE TOLD SUCH DAMAGES WERE POSSIBLE AND EVEN IF THEY WERE FORESEEABLE.</li>
            <li><strong>Output and sharing.</strong> The Unspool Parties will not be liable for decisions you make or actions you take based on a reel or other Output, including errors, omissions or offensive material in AI-generated content, for anything that happens because you shared a reel, a Share Link or a Team’s content, or for the conduct of other users or third parties.</li>
            <li><strong>Security and events outside our control.</strong> The Unspool Parties will not be liable for loss caused by unauthorized access to your account that results from you not keeping your password or devices secure, by your failure to keep your own copies, or by events outside our reasonable control (<See id="general" />).</li>
            <li><strong>CAP ON LIABILITY.</strong> THE UNSPOOL PARTIES’ TOTAL LIABILITY FOR ALL CLAIMS ARISING OUT OF OR RELATED TO THESE TERMS OR THE SERVICE, TAKEN TOGETHER, IS LIMITED TO THE GREATER OF (A) THE AMOUNT YOU PAID US FOR THE SERVICE IN THE 12 MONTHS BEFORE THE EVENT GIVING RISE TO THE FIRST CLAIM, AND (B) {CAP}.</li>
          </ul>
          <p>These limits apply whatever the legal theory (contract, warranty, tort including negligence, strict liability, statute, misrepresentation or otherwise), even if a limited remedy fails of its essential purpose, and they apply to the Unspool Parties together, not to each separately. They are an essential part of the bargain between you and us, and our prices, including the free plan, reflect them.</p>
          <p>They don’t limit liability that can’t be limited or excluded by Law, such as liability for death or personal injury caused by negligence, for fraud or fraudulent misrepresentation, or for gross negligence or wilful misconduct where the Law doesn’t allow that to be limited. Some states and countries don’t allow the exclusion or limitation of incidental or consequential damages, so some of the limits above may not apply to you, and in that case our liability is limited to the fullest extent the Law allows. If you are a Consumer in the EU or UK, we are responsible for loss you suffer that is a foreseeable result of our breach of these Terms or our failure to use reasonable care and skill, as the Law requires, but we are not responsible for loss that was not foreseeable or for business losses (<See id="consumers" />).</p>
        </Section>

        <Section id="indemnity">
          <LegalSummary>If your content, your sharing, your team activity or your breach of these Terms causes a claim against us, you cover our costs, where the law allows.</LegalSummary>
          <p>If you use the Service other than as a Consumer, or otherwise to the extent the Law allows, you agree to defend, indemnify and hold harmless Unspool and the other Unspool Parties from and against any claims, demands, actions, investigations, losses, damages, liabilities, fines, penalties, settlements, costs and expenses (including reasonable legal and expert fees) brought or imposed by a third party or a government authority that arise out of or relate to:</p>
          <ul>
            <li>Your Content, including any document you upload, type or paste, and any claim that it infringes, misappropriates or violates someone’s rights or contains personal information you had no right to share;</li>
            <li>your use or misuse of the Service or any Output, including any reel you downloaded, posted or relied on;</li>
            <li>Share Links you created and anything that happens because you shared a reel;</li>
            <li>your activity as a Manager or Member of a Team, including documents you added and your use of progress information;</li>
            <li>your breach of these Terms or any additional terms;</li>
            <li>your violation of any Law or of anyone else’s rights; or</li>
            <li>your negligence, fraud or wilful misconduct, or any chargeback or payment you were not authorized to make.</li>
          </ul>
          <p>We may choose to control the defense and settlement of any claim covered by this section, at your expense, and you agree to cooperate with us in that defense and to give us the information and help we reasonably ask for. You may not settle a claim that affects us or the other Unspool Parties without our prior written consent. We will tell you about a claim we ask you to cover, but a delay in telling you only reduces your obligations to the extent it actually harms you. This section survives the end of these Terms.</p>
        </Section>

        <Section id="disputes">
          <LegalSummary>Before any arbitration or lawsuit, send us a written notice and give us 30 days to try to fix the problem.</LegalSummary>
          <p><strong>Talk to us first.</strong> Most problems can be sorted out quickly by email. Before either of us starts an arbitration or a court case (other than a small-claims case or a claim for urgent injunctive relief described in <See id="arbitration" />), the person with the complaint must first try to resolve it informally as follows.</p>
          <ul>
            <li><strong>Send a written notice.</strong> If you have a dispute with us, email <Mail to={CONTACT} /> with the subject line “Notice of dispute”. Include your name, the email address on your account, a description of the problem, what you would like us to do, and your signature (a typed name is enough). If we have a dispute with you, we will send a notice to the email address on your account.</li>
            <li><strong>Allow 30 days.</strong> Give the other side 30 days from receiving the notice to try to resolve the dispute. During that time, either of us may ask for an individual phone or video call to discuss it in good faith. If you have a lawyer, they may join, but you must take part personally.</li>
            <li><strong>Deadlines pause.</strong> While this informal process is running, any time limit for bringing the claim is paused, so you don’t lose a claim by trying to settle it with us first.</li>
            <li><strong>It is required.</strong> This step is a condition for starting an arbitration or court case. An arbitrator or court may dismiss or pause a case started without it.</li>
          </ul>
        </Section>

        <Section id="arbitration">
          <LegalSummary>If you live in the US, disputes go to individual arbitration, not court, and not as a class action or before a jury, with exceptions for small claims and intellectual property. You can opt out within 30 days.</LegalSummary>
          <p><strong>Please read this section carefully. It affects your rights. If you live in the United States, it requires you and us to resolve most disputes through binding individual arbitration, and it limits the ways you can seek relief from us. It does not apply to Consumers who live in the European Union, the United Kingdom or anywhere else where the Law does not allow it to bind them (<See id="consumers" />).</strong></p>
          <LegalH3>What this agreement covers</LegalH3>
          <p>Except as set out under “Exceptions” below, you and Unspool agree that any dispute, claim or controversy between you and us arising out of or relating to these Terms, the Privacy Policy, the Service, any Output, any payment or subscription, or any advertising or communication about the Service, whether based in contract, tort, statute, fraud, misrepresentation or any other legal theory, and whether it arose before or after you agreed to these Terms (a “Dispute”), will be resolved by binding individual arbitration and not in court. “Unspool” here includes the other Unspool Parties. This agreement is governed by the US Federal Arbitration Act (9 U.S.C. § 1 and following), and it survives the end of these Terms and of your account.</p>
          <LegalH3>Exceptions</LegalH3>
          <ul>
            <li><strong>Small claims.</strong> Either of us may instead bring an individual claim in a small-claims court if it qualifies and stays there as an individual claim.</li>
            <li><strong>Intellectual property and misuse.</strong> Either of us may bring a claim in court for injunctive or other equitable relief to stop the actual or threatened infringement, misappropriation or violation of copyright, trademark, trade secret, patent or other intellectual property rights, or unauthorized access to or abuse of the Service (such as scraping, attacks or getting around security).</li>
            <li><strong>Opting out.</strong> This section does not apply if you opt out as described below.</li>
          </ul>
          <LegalH3>Who decides what</LegalH3>
          <p>The arbitrator decides all questions about the Dispute, including questions about whether a Dispute must be arbitrated and about the interpretation, scope, validity and enforceability of this arbitration agreement, except that a court (not an arbitrator) decides: whether the class action, representative action and jury waivers are valid and enforceable; any question about the mass arbitration procedure below; and whether a claim falls within the “Exceptions” above.</p>
          <LegalH3>Starting an arbitration</LegalH3>
          <p>After the informal resolution step in <See id="disputes" />, either of us may start an arbitration. The arbitration will be administered by the American Arbitration Association (“AAA”) under its Consumer Arbitration Rules or, if you use the Service other than as a Consumer, its Commercial Arbitration Rules, in each case as in effect when the arbitration is started and as changed by this section (the “AAA Rules”). The AAA Rules are available at adr.org. If the AAA is not available or will not administer the arbitration, we will agree on another administrator in good faith or, if we can’t agree, a court may appoint one. The party starting the arbitration must send a copy of the demand to the other side (to us by email at <Mail to={CONTACT} />; to you at the email address on your account). The demand must be signed by the person bringing the claim, and must describe the claim and the relief sought.</p>
          <LegalH3>How the arbitration works</LegalH3>
          <ul>
            <li><strong>One arbitrator.</strong> A single neutral arbitrator will decide the Dispute, applying the Law described in <See id="governing-law" /> and these Terms, and can award the same individual damages and relief that a court could award on an individual basis, subject to the limits in these Terms.</li>
            <li><strong>Where.</strong> For claims of US$25,000 or less, the arbitration will be decided on written submissions alone unless the arbitrator decides a hearing is needed. Any hearing will take place by video or phone where possible. If an in-person hearing is needed, it will take place in the county where you live (or, for a business, the county where it has its principal place of business), unless we both agree otherwise.</li>
            <li><strong>Fees.</strong> Filing, administration and arbitrator fees will be paid as the AAA’s fee schedule for consumer arbitrations provides, and we will pay the fees that those rules require a business to pay; those rules limit the fees a Consumer pays. For business users, fees are paid as the AAA’s Commercial Arbitration Rules provide. Each of us pays our own legal fees and costs, unless the arbitrator awards them under applicable Law or these Terms. If the arbitrator finds that a claim or defense was frivolous or brought for an improper purpose, the arbitrator may order the party that brought it to pay the other side’s fees and costs to the extent the Law allows.</li>
            <li><strong>Confidentiality.</strong> To the extent the Law allows, the arbitration and any award will be kept confidential, except as needed to enforce the award or as required by Law.</li>
            <li><strong>Award.</strong> The arbitrator will give a written decision explaining the essential findings. Judgment on the award may be entered in any court with jurisdiction. An award has no effect on any other Dispute or party.</li>
          </ul>
          <LegalH3>Class action and representative action waiver</LegalH3>
          <p><strong>YOU AND UNSPOOL AGREE THAT EACH OF US MAY BRING DISPUTES AGAINST THE OTHER ONLY IN AN INDIVIDUAL CAPACITY, AND NOT AS A PLAINTIFF OR CLASS MEMBER IN ANY PURPORTED CLASS, COLLECTIVE, CONSOLIDATED, PRIVATE ATTORNEY GENERAL OR REPRESENTATIVE PROCEEDING.</strong> The arbitrator may not consolidate more than one person’s claims (except as described under “Mass arbitration” below), may not preside over any form of class or representative proceeding, and may award relief (including declaratory or injunctive relief) only in favor of the individual party seeking it and only to the extent needed for that party’s individual claim.</p>
          <LegalH3>Jury trial waiver</LegalH3>
          <p><strong>TO THE EXTENT THE LAW ALLOWS, YOU AND UNSPOOL WAIVE ANY RIGHT TO A JURY TRIAL</strong> for any Dispute, including one that goes to court because it is not arbitrated for any reason.</p>
          <LegalH3>Mass arbitration</LegalH3>
          <p>If 25 or more demands for arbitration that raise similar claims are filed against us, or by us, by the same or coordinated lawyers or organizations within 90 days of each other, they will be handled in stages. First, up to 10 demands (half chosen by each side) will proceed as individual arbitrations, each before a different arbitrator, while the rest are paused and no fees are due on them. After those are decided, the parties will try in good faith to resolve the remaining demands, for example through mediation. If they are not resolved, the remaining demands will proceed in batches of up to 50, with one arbitrator deciding each batch, and the administrator’s fees charged per batch rather than per demand. Any time limit for a paused demand stays paused until it proceeds. A court may enforce this procedure.</p>
          <LegalH3>Public injunctive relief</LegalH3>
          <p>If the Law that applies to you does not allow a claim for public injunctive relief (relief whose main purpose and effect is to prevent unlawful acts that threaten the public) to be waived or sent to arbitration, that claim will be decided by a court in the venue described in <See id="governing-law" />, after any individual claims have been arbitrated, and the court case will be paused until the arbitration ends.</p>
          <LegalH3>Your right to opt out</LegalH3>
          <p><strong>You can opt out of this arbitration agreement within 30 days</strong> of the date you first accepted these Terms (for existing users, the date you first accept this version of the Terms). To opt out, email <Mail to={CONTACT} /> from the address on your account, with the subject line “Arbitration opt-out”, saying that you opt out of arbitration and including your name and the email address on your account. Your opt-out is effective when you send it within the 30 days. Opting out only affects this section: the rest of these Terms continue to apply, and any Dispute will be decided in court as described in <See id="governing-law" />. Opting out of this version also means you are not bound by any arbitration agreement in an earlier version.</p>
          <LegalH3>Changes to this section</LegalH3>
          <p>If we make a material change to this section (other than a change to our contact details), you may reject it by emailing us within 30 days of the change taking effect, and in that case the version of this section that applied immediately before the change will continue to apply to Disputes between us.</p>
          <LegalH3>If part of this section is unenforceable</LegalH3>
          <p>If a court decides that any part of this section is unenforceable, that part will be severed and the rest will continue to apply, except that: if the class action or representative action waiver is found unenforceable for a particular claim or type of relief, that claim or relief (and only that) will be removed from arbitration and decided by a court, after any arbitrable claims are arbitrated; and if this whole section is found not to apply to a Dispute, the Dispute will be decided by a court as described in <See id="governing-law" />, and the jury waiver above will still apply to the extent the Law allows.</p>
        </Section>

        <Section id="governing-law">
          <LegalSummary>The law of the place named here governs these Terms, cases that aren’t arbitrated go to its courts, and claims must be brought within a year where the law allows.</LegalSummary>
          <LegalH3>Governing law</LegalH3>
          <p>These Terms, and any Dispute arising out of or relating to them or the Service, are governed by the laws of the Commonwealth of Massachusetts and applicable US federal law, without regard to conflict-of-law rules, and the arbitration agreement in <See id="arbitration" /> is governed by the US Federal Arbitration Act. The United Nations Convention on Contracts for the International Sale of Goods and the Uniform Computer Information Transactions Act (where enacted) do not apply.</p>
          <LegalH3>Where cases are heard</LegalH3>
          <p>Subject to <See id="arbitration" /> and <See id="consumers" />, any Dispute that is not arbitrated, and any claim that falls within the arbitration exceptions, will be decided exclusively by the state and federal courts located in Massachusetts, and you and we agree to submit to their personal jurisdiction and venue and waive any objection that those courts are an inconvenient forum. Either of us may still bring an individual claim in a small-claims court if it qualifies, and we may seek injunctive relief to protect our intellectual property or the Service in any court with jurisdiction.</p>
          <LegalH3>Time limit for claims</LegalH3>
          <p>To the extent the Law allows, any claim you have arising out of or relating to these Terms or the Service must be brought (in arbitration or, where allowed, in court) within one year after the claim arises, not counting any time paused under <See id="disputes" />; otherwise it is permanently barred. This doesn’t shorten any time limit that the Law says can’t be shortened.</p>
        </Section>

        <Section id="consumers">
          <LegalSummary>If you are a consumer in the EU, the UK, Australia or anywhere else with rights that a contract can’t remove, you keep those rights, and arbitration doesn’t apply where it can’t.</LegalSummary>
          <p>Nothing in these Terms takes away any right you have as a Consumer under mandatory consumer protection law that can’t be excluded or limited by contract. Where these Terms conflict with such a right, the right applies.</p>
          <ul>
            <li><strong>European Union and United Kingdom.</strong> If you are a Consumer living in the EU or the UK, <See id="arbitration" /> (arbitration, the class action waiver and the jury waiver) does not apply to you; you keep the benefit of the mandatory laws of the country where you live, and you may bring proceedings in the courts of that country as well as those named in <See id="governing-law" />. Your statutory rights in relation to digital content and digital services (for example, to a remedy if they are faulty or not as described) are not affected by the disclaimers, limits or no-refund terms in these Terms. Consumers in the EU can also find out about out-of-court resolution options from their national consumer authorities.</li>
            <li><strong>Right of withdrawal.</strong> Where the Law gives you a right to withdraw from a purchase within a cooling-off period, you agree that by completing a purchase you ask us to start providing it straight away, and you acknowledge that you lose that right once we have started, to the extent the Law allows (<See id="refunds" />).</li>
            <li><strong>Australia and New Zealand.</strong> If the Australian Consumer Law or the New Zealand Consumer Guarantees Act applies to you, you have guarantees that can’t be excluded, and nothing in these Terms excludes them. Where the Law allows us to limit our liability for breaching a guarantee, our liability is limited to supplying the service again or paying the cost of having it supplied again.</li>
            <li><strong>Other places.</strong> If you live anywhere else where the Law gives Consumers rights that these Terms can’t take away, including rights about arbitration, class actions, jury trials, venue, time limits, warranties, liability or refunds, those rights apply, and the rest of these Terms continue to apply as far as the Law allows.</li>
            <li><strong>United States.</strong> Some US states give Consumers rights that limit how far warranties and liability can be excluded, or that set rules for automatic renewals. Where those rights apply to you, nothing in these Terms limits them.</li>
          </ul>
        </Section>

        <Section id="export">
          <LegalSummary>You can’t use Unspool from sanctioned places, if you are on a sanctions list, or to break export laws.</LegalSummary>
          <p>You may not use, access, export or re-export the Service, or any Output, in violation of US or other applicable export control and economic sanctions laws. You confirm that you are not located in, ordinarily resident in, or organized under the laws of a country or region subject to comprehensive US sanctions, that you are not on any US government list of prohibited or restricted parties (such as the Specially Designated Nationals list) or any similar list of another country, and that you are not owned or controlled by, or acting for, anyone who is. Don’t upload export-controlled technical data or use the Service for any purpose prohibited by those laws. We may block access from places, and close accounts of people, where we believe that is needed to comply with these laws.</p>
        </Section>

        <Section id="general">
          <LegalSummary>Standard legal terms: these Terms are the whole agreement, a clause that fails doesn’t affect the rest, we can transfer the agreement in a sale of the business, and some parts survive after you leave.</LegalSummary>
          <ul>
            <li><strong>Entire agreement.</strong> These Terms, together with the Privacy Policy, anything shown to you at checkout and any additional terms that apply, are the whole agreement between you and us about the Service and replace any earlier agreements, statements or understandings about it. You have not relied on any statement that isn’t in them.</li>
            <li><strong>Order of precedence.</strong> If these Terms and the Privacy Policy conflict about how we handle personal information, the Privacy Policy applies. A separate written agreement for Unspool for Teams applies over these Terms where they conflict. Otherwise these Terms apply.</li>
            <li><strong>Severability.</strong> If any part of these Terms is found to be invalid, illegal or unenforceable, it will be changed and interpreted to achieve its purpose as far as the Law allows, and if that isn’t possible it will be removed, and the rest of these Terms will stay in full effect. (<See id="arbitration" /> has its own rules about severability.)</li>
            <li><strong>No waiver.</strong> If we don’t enforce a right or provision straight away, or at all in a particular case, we haven’t given it up. A waiver only counts if it is in writing and signed or sent by us, and it applies only to the specific case.</li>
            <li><strong>Assignment.</strong> You may not assign, transfer or delegate your rights or obligations under these Terms, by operation of law or otherwise, without our prior written consent; any attempt to do so is void. We may assign or transfer ours, in whole or in part, without your consent, including as part of a merger, acquisition, reorganization or sale of all or part of our business or assets, as long as your rights under these Terms are not reduced as a result.</li>
            <li><strong>Events beyond our control (force majeure).</strong> We are not responsible for any delay or failure to perform caused by events beyond our reasonable control, such as outages or failures at our providers (including AI, voice, hosting, database, payment and email providers), internet, telecommunications or power failures, cyberattacks, government action, changes in the Law, labor disputes, epidemics, pandemics, war, terrorism, fire, flood, earthquake or other natural disasters.</li>
            <li><strong>Survival.</strong> Any provision that by its nature should survive the end of these Terms or of your account will survive, including those on your promises about your content and the license for content that remains, AI output disclaimers, payments owed, the no-refund terms, chargebacks, credits, intellectual property, feedback, termination, disclaimers, limitation of liability, indemnity, informal dispute resolution, arbitration, governing law, export controls and these general terms.</li>
            <li><strong>Notices.</strong> We may send notices to the email address on your account or show them in the app; they count as received when sent or shown. You can send notices to us, including formal legal notices, by email to <Mail to={CONTACT} />; they are effective when sent.</li>
            <li><strong>Electronic communications.</strong> Your consent to receive communications electronically, and its effect, are described in <See id="communications" />.</li>
            <li><strong>Relationship.</strong> Nothing in these Terms creates a partnership, joint venture, employment, fiduciary or agency relationship between you and us, and neither of us can bind the other.</li>
            <li><strong>No third-party beneficiaries.</strong> These Terms are for the benefit of you and us only. No one else has rights under them, except the other Unspool Parties where a section says it protects them.</li>
            <li><strong>Equitable relief.</strong> A breach of the sections on prohibited uses, intellectual property or security could cause us harm that money alone can’t remedy, so we may seek an injunction or other equitable relief, in addition to any other remedy, without having to post a bond where the Law allows.</li>
            <li><strong>Remedies are cumulative.</strong> Our rights and remedies under these Terms are in addition to any other rights and remedies we have under the Law, except where these Terms say otherwise.</li>
            <li><strong>Interpretation.</strong> These Terms will be interpreted fairly according to their plain meaning, and, to the extent the Law allows, not strictly against either party because that party drafted them.</li>
            <li><strong>Headings.</strong> Headings and summaries are for convenience only and do not affect interpretation (<See id="definitions" />).</li>
            <li><strong>Language.</strong> These Terms are written in English. If we provide a translation, the English version applies if there is any conflict, unless the Law says otherwise.</li>
          </ul>
        </Section>

        <Section id="changes">
          <LegalSummary>We may update these Terms. We give at least 14 days’ notice of significant changes, may ask you to agree again, and changes don’t reach back in time.</LegalSummary>
          <p>We may update these Terms from time to time, for example when we add features, change pricing, change providers or respond to new laws. The date at the top shows when they last changed, and we keep earlier versions available on request.</p>
          <ul>
            <li><strong>Notice of significant changes.</strong> If a change is significant, we will tell signed-in users by email or with a notice in the app at least 14 days before it takes effect, unless the change is needed sooner for legal or security reasons.</li>
            <li><strong>Agreeing to updated Terms.</strong> We may ask you to confirm that you agree to updated Terms before you continue using your account, for example with a prompt that summarizes the main changes and links to the full text. When you agree, we record which version you agreed to, when and how, together with a hashed version of your network address and your browser type, as evidence of your agreement. If you don’t agree, you can sign out and stop using the Service.</li>
            <li><strong>Continuing to use the Service.</strong> If you keep using Unspool after the changes take effect, you accept the updated Terms to the extent the Law allows. If you don’t agree, you can stop using the Service, cancel any subscription and delete your account.</li>
            <li><strong>No retroactive changes.</strong> Changes won’t apply retroactively, and changes to payment terms won’t apply to a Billing Period you have already paid for. Disputes that arose before a change are governed by the version that applied when they arose, except as described in <See id="arbitration" />.</li>
          </ul>
        </Section>

        <Section id="contact">
          <p>For anything about Unspool or these Terms, including support, billing, cancellations, chargebacks, legal notices, privacy questions and requests about your data, copyright notices and counter-notices, security reports, notices of dispute and arbitration opt-outs, email <Mail to={CONTACT} />. Please write from the email address on your account if your message is about your account, and use the subject lines given in the relevant section where there is one.</p>
          <p>Unspool is a business operated from Massachusetts, United States. We send notices to you at the email address on your account.</p>
        </Section>
      </article>
    </MarketingPage>
  );
}
