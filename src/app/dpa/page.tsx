import type { Metadata } from "next";
import Link from "next/link";
import { LegalH3, LegalHeader, LegalSection, LegalSummary, LegalTable, LegalToc, type TocItem } from "@/components/legal/legal-doc";
import { MarketingPage } from "@/components/shell/marketing-page";
import { onSite } from "@/components/analytics/site";

export const metadata: Metadata = onSite({
  title: "Data Processing Addendum",
  alternates: { canonical: "/dpa" },
  description:
    "The Data Processing Addendum for organizations that use Unspool for Teams: roles, the processing we do on your behalf, security measures, sub-processors, international transfers (EU Standard Contractual Clauses and the UK Addendum), breach notice, deletion, audits and US state privacy law terms.",
  openGraph: { url: "/dpa", title: "Unspool Data Processing Addendum", description: "The Data Processing Addendum for organizations that use Unspool for Teams.", siteName: "Unspool", type: "website", images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Unspool — One document into reels" }] },
});

const EFFECTIVE = "December 3, 2026";
const CONTACT = "hello@unspool.cc";

const SECTIONS = [
  { id: "about", title: "About this Addendum" },
  { id: "definitions", title: "Definitions" },
  { id: "roles", title: "Roles and scope" },
  { id: "details", title: "Details of the processing" },
  { id: "instructions", title: "Your instructions" },
  { id: "customer", title: "Your responsibilities" },
  { id: "personnel", title: "Our people and confidentiality" },
  { id: "security", title: "Security" },
  { id: "subprocessors", title: "Sub-processors" },
  { id: "transfers", title: "International transfers" },
  { id: "requests", title: "Requests from individuals" },
  { id: "assistance", title: "Assessments and regulators" },
  { id: "breach", title: "Personal Data Breaches" },
  { id: "deletion", title: "Deletion and return" },
  { id: "audits", title: "Information and audits" },
  { id: "us-law", title: "US state privacy laws" },
  { id: "liability", title: "Liability" },
  { id: "precedence", title: "Order of precedence" },
  { id: "term", title: "Term, changes and governing law" },
  { id: "contact", title: "Contact" },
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

export default function DpaPage() {
  return (
    <MarketingPage>
      <article className="prose-unspool legal-dense max-w-[760px] pt-14">
        <LegalHeader
          title="Data Processing Addendum"
          effective={EFFECTIVE}
          // A clarification (Dec 17 2026): the security list now says which IP addresses are hashed; no obligation changed.
          updated="December 17, 2026"
          intro={
            <>
              <p className="mt-6">
                This Data Processing Addendum (the “Addendum”) applies when an organization uses Unspool for Teams and, in doing so, has Unspool process personal data on its behalf. It forms part of our{" "}
                <Link href="/terms">Terms of Service</Link> (the “Terms”) between Unspool, operated from Massachusetts, United States (“Unspool”, “we”, “us”) and the organization (“Customer”, “you”). It should be read together with our{" "}
                <Link href="/privacy">Privacy Policy</Link>.
              </p>
              <p>It applies automatically: you don’t need to sign anything. If your organization needs a countersigned copy for its records, email us at <Mail to={CONTACT} /> and we will send one with the same terms.</p>
            </>
          }
        />

        <LegalToc items={[...SECTIONS]} />

        <Section id="about">
          <LegalSummary>This Addendum covers the personal data we handle for an organization that runs Teams. It applies on its own, as part of the Terms, from the moment the organization uses Teams.</LegalSummary>
          <p>Unspool for Teams lets an organization share training reels with its people and see their progress (Terms, section “Unspool for Teams”). When it does, we handle some personal data for the organization rather than for ourselves: for example, the progress of the organization’s Members on its training reels, and any personal data inside the training documents its Managers add. Data protection laws such as the EU General Data Protection Regulation, the UK GDPR, the Swiss Federal Act on Data Protection and several US state privacy laws require a written contract for that kind of processing. This Addendum is that contract.</p>
          <p>This Addendum takes effect on the earlier of the date a Manager first creates a Team or adds a training document for Customer, and the date Customer signs a separate order or agreement for Unspool for Teams that refers to it. A Manager who accepts the Terms while using Teams for an organization confirms that they are authorized to bind that organization to this Addendum.</p>
          <p>This Addendum does not cover personal data that we handle for our own purposes as an independent controller, such as each person’s Unspool account, sign-in details, payments, the content they upload for themselves and our security and fraud-prevention records. Our Privacy Policy describes that processing.</p>
        </Section>

        <Section id="definitions">
          <LegalSummary>The usual data-protection terms, with the meanings the laws give them.</LegalSummary>
          <ul>
            <li><strong>“Data Protection Laws”</strong> means all laws on privacy and the processing of personal data that apply to the processing under this Addendum, including, where they apply, the GDPR, the UK GDPR and the UK Data Protection Act 2018, the Swiss Federal Act on Data Protection, and US state laws such as the California Consumer Privacy Act as amended (the “CCPA”).</li>
            <li><strong>“GDPR”</strong> means Regulation (EU) 2016/679. <strong>“UK GDPR”</strong> means the GDPR as it forms part of UK law.</li>
            <li><strong>“Customer Personal Data”</strong> means personal data that we process on Customer’s behalf when providing Unspool for Teams, as described in <See id="details" />.</li>
            <li><strong>“Controller”</strong>, <strong>“Processor”</strong>, <strong>“Data Subject”</strong>, <strong>“Personal Data”</strong>, <strong>“Processing”</strong> and <strong>“Supervisory Authority”</strong> have the meanings in the GDPR, and the equivalent terms in other Data Protection Laws (such as “business”, “service provider” and “contractor” under the CCPA) are read accordingly.</li>
            <li><strong>“Personal Data Breach”</strong> means a breach of security leading to the accidental or unlawful destruction, loss, alteration, unauthorized disclosure of, or access to, Customer Personal Data.</li>
            <li><strong>“Sub-processor”</strong> means another company we engage that processes Customer Personal Data for us.</li>
            <li><strong>“SCCs”</strong> means the standard contractual clauses approved by the European Commission in Implementing Decision (EU) 2021/914. <strong>“UK Addendum”</strong> means the International Data Transfer Addendum to the SCCs issued by the UK Information Commissioner under section 119A of the Data Protection Act 2018.</li>
            <li><strong>“Team”</strong>, <strong>“Manager”</strong> and <strong>“Member”</strong> have the meanings in the Terms. Other capitalized words have the meanings in the Terms.</li>
          </ul>
        </Section>

        <Section id="roles">
          <LegalSummary>For Teams data, your organization decides and we process for you. For each person’s own Unspool account, we decide, under our Privacy Policy.</LegalSummary>
          <ul>
            <li><strong>Customer as controller.</strong> For Customer Personal Data, Customer is the controller (or, where Customer acts for another controller, a processor on that controller’s behalf), and we are Customer’s processor (or sub-processor). Where Customer is a processor, it confirms that its instructions, including the appointment of Unspool, have been authorized by the relevant controller.</li>
            <li><strong>Unspool as independent controller.</strong> Each person who uses Unspool, including a Member who joins Customer’s Team, has their own Unspool account under the Terms. For that account and everything in it other than Customer Personal Data, we act as an independent controller under our Privacy Policy, not on Customer’s behalf. Customer does not control and has no access to that data, beyond what Teams shows Managers.</li>
            <li><strong>Each party’s compliance.</strong> Each party will comply with the Data Protection Laws that apply to it in connection with the processing under this Addendum.</li>
          </ul>
        </Section>

        <Section id="details">
          <LegalSummary>What we process for you: Members’ Team membership and progress on your training reels, and anything personal in the training documents your Managers add.</LegalSummary>
          <LegalTable
            head={["Item", "Description"]}
            rows={[
              ["Subject matter", "Providing Unspool for Teams to Customer under the Terms: hosting Teams, sharing Customer’s training reels with its Members and showing Managers their Members’ progress."],
              ["Duration", "For as long as Customer uses Unspool for Teams, and afterwards until the data is deleted under " + `section ${sec("deletion")}.`],
              [
                "Nature and purpose",
                "Storing, organizing, retrieving, displaying, transmitting and deleting Customer Personal Data, and turning training documents into reels (which includes sending their text to AI providers that act as our Sub-processors), so that Members can watch Customer’s training and Managers can see progress.",
              ],
              ["Categories of Data Subjects", "Customer’s Managers and Members (for example, employees, contractors, volunteers, students or other people Customer invites to its Teams), and any individuals mentioned in the training documents Customer’s Managers add."],
              [
                "Categories of personal data",
                "Team membership (the Team, role and joining date); each Member’s display name and a masked form of their email address as shown to Managers; for each training document, which reels a Member watched, how many quiz questions they answered and their first answer to each; invite and join records; and any personal data contained in training documents and the reels made from them.",
              ],
              [
                "Special categories",
                "None are required or intended. Customer should not put special categories of personal data (such as health, biometric or religious data) or data about criminal convictions into training documents unless it has a lawful basis and has told us in writing first.",
              ],
              ["Frequency", "Continuous, while Customer uses Unspool for Teams."],
              ["Retention", "As described in " + `section ${sec("deletion")}.`],
            ]}
          />
        </Section>

        <Section id="instructions">
          <LegalSummary>We only process your Teams data on your instructions, which are the Terms, this Addendum and how your Managers use Teams.</LegalSummary>
          <ul>
            <li><strong>Documented instructions.</strong> We will process Customer Personal Data only on Customer’s documented instructions. Customer’s complete instructions at the time this Addendum takes effect are the Terms, this Addendum and the choices Customer’s Managers make in the Service (such as creating Teams, adding or removing training documents, changing invite codes and removing Members). Further instructions must be in writing, consistent with the Terms and technically feasible; if an additional instruction would cost us more to follow, we may require Customer to pay for it before we do.</li>
            <li><strong>Unlawful instructions.</strong> We will tell Customer promptly if we believe an instruction infringes Data Protection Laws. We are not required to follow such an instruction and may suspend the affected processing until Customer changes or confirms it in writing.</li>
            <li><strong>Legal requirements.</strong> We may also process Customer Personal Data where a law of the United States, the EU, an EU member state or the UK that applies to us requires it. In that case we will tell Customer of that legal requirement before processing, unless the law prohibits it on important grounds of public interest.</li>
            <li><strong>No other use.</strong> We will not use Customer Personal Data for our own purposes, sell it, share it for cross-context behavioral advertising, or use it to train AI models.</li>
          </ul>
        </Section>

        <Section id="customer">
          <LegalSummary>You make sure you can lawfully share training and see progress, and you tell your people about it.</LegalSummary>
          <ul>
            <li><strong>Lawful basis and notices.</strong> Customer is responsible for having a lawful basis for the processing it instructs, and for giving its Members and any other Data Subjects the notices, and getting any consents, that Data Protection Laws require, including telling Members that their Managers can see their progress.</li>
            <li><strong>Content of training documents.</strong> Customer is responsible for the personal data in the training documents its Managers add, and for making sure it has the right to make that content available to every Member of the Team and to have it processed as described in this Addendum, including by AI providers.</li>
            <li><strong>Use of progress data.</strong> Customer will not use progress data as the only basis for decisions that produce legal or similarly significant effects on a Member (Terms, “Managers’ responsibilities”), and is responsible for any decisions it makes.</li>
            <li><strong>Its own accounts.</strong> Customer is responsible for who it makes a Manager, for keeping invite links and codes to the people it means to invite, and for changing an invite code if it is shared more widely.</li>
          </ul>
        </Section>

        <Section id="personnel">
          <LegalSummary>Only the people who run Unspool can reach your data, and only when they need to.</LegalSummary>
          <p>We will make sure that anyone we authorize to process Customer Personal Data is bound by a duty of confidentiality (by contract or by law) and processes it only as needed to provide, secure, support and maintain the Service, to investigate abuse, or to comply with law. Access is limited to the people who operate Unspool and need it for those purposes.</p>
        </Section>

        <Section id="security">
          <LegalSummary>We keep technical and organizational measures in place that suit the risk, and we keep improving them. The main ones are listed here.</LegalSummary>
          <p>Taking into account the state of the art, the costs of implementation and the nature, scope, context and purposes of the processing, as well as the risks to individuals, we will implement and maintain appropriate technical and organizational measures to protect Customer Personal Data, as required by Article 32 of the GDPR. Our measures include:</p>
          <ul>
            <li><strong>Encryption.</strong> All connections to the Service use HTTPS (TLS), with HTTP Strict Transport Security. Data is stored with infrastructure providers that encrypt it at rest.</li>
            <li><strong>Access control in the database.</strong> Row-level security is enabled on our tables, and they are not readable or writable directly from the browser; data is reached only through our own server code, which checks the signed-in account and its role (for example, that someone is a Manager of the Team) on every request.</li>
            <li><strong>Data minimization.</strong> Managers see a masked email address, not the full one, and only progress on their own Team’s training documents. IP addresses used for rate limits are stored as keyed hashes rather than in plain form. (Our own visit log, which we keep as a controller under our Privacy Policy and not on Customer’s behalf, does keep IP addresses, for 90 days, for security and abuse prevention.)</li>
            <li><strong>Abuse protection.</strong> Rate limits on sign-in, uploads, joining Teams and other sensitive actions; cross-site request forgery protection; a content security policy and other security headers; and checks on uploaded files before they are read.</li>
            <li><strong>Administrative access.</strong> Administrative tools are limited to the operator’s account, and actions that change accounts or data require a fresh passkey confirmation. Administrative actions are logged.</li>
            <li><strong>Secrets.</strong> API keys and credentials are kept in our hosting provider’s encrypted environment settings, not in our source code, and are rotated when there is reason to.</li>
            <li><strong>Payments.</strong> Card details are handled by Stripe and never reach our servers.</li>
            <li><strong>Testing and fixes.</strong> We review the Service for security issues, including after significant changes, and fix vulnerabilities in proportion to their risk.</li>
          </ul>
          <p>We may update these measures over time, provided the overall level of protection is not reduced. Customer acknowledges that these measures are appropriate for the processing described in <See id="details" />.</p>
        </Section>

        <Section id="subprocessors">
          <LegalSummary>We use the providers listed in our Privacy Policy. We give notice before adding one, and you can object.</LegalSummary>
          <ul>
            <li><strong>General authorization.</strong> Customer gives us general written authorization to engage Sub-processors. Our current Sub-processors, what each does and where it processes data, are listed in the providers table in our <Link href="/privacy#sharing">Privacy Policy</Link>, which Customer has reviewed and approves. Not every provider on that list processes Customer Personal Data: for example, our payment processor does not.</li>
            <li><strong>Our obligations.</strong> We will impose on each Sub-processor, by written contract, data protection obligations that offer at least the same level of protection for Customer Personal Data as this Addendum, to the extent applicable to the service it provides. We remain responsible to Customer for each Sub-processor’s performance of its obligations, as required by Data Protection Laws.</li>
            <li><strong>Changes.</strong> We will update the list in our Privacy Policy at least 10 days before a new Sub-processor begins processing Customer Personal Data, and on request we will email Customer’s designated contact when we do. In an emergency (for example, to keep the Service running or secure when a provider fails), we may give shorter notice, and will do so as soon as reasonably possible.</li>
            <li><strong>Objections.</strong> Customer may object to a new Sub-processor on reasonable data protection grounds by emailing <Mail to={CONTACT} /> within the notice period. We will then discuss the objection in good faith and try to offer a reasonable alternative. If we cannot, Customer may stop using Unspool for Teams, and delete its Teams, as its remedy; any amounts Customer has paid under a separate Teams agreement for the period after it stops are handled as that agreement provides.</li>
          </ul>
        </Section>

        <Section id="transfers">
          <LegalSummary>We are in the US. Transfers from Europe, the UK and Switzerland are covered by the EU Standard Contractual Clauses and the UK Addendum, which are built into this Addendum.</LegalSummary>
          <p>We and most of our Sub-processors are located in the United States, and Customer Personal Data may be processed there and in other countries where our Sub-processors operate. Where Data Protection Laws require a transfer mechanism for a transfer of Customer Personal Data to us, the following apply, in this order: (a) any adequacy decision or framework that covers the transfer, including the EU–US Data Privacy Framework and its UK and Swiss extensions where the recipient is certified; and otherwise (b) the clauses below.</p>
          <LegalH3>Transfers from the EEA</LegalH3>
          <p>The SCCs are incorporated into this Addendum by reference and apply as follows: Module Two (controller to processor) applies where Customer is a controller, and Module Three (processor to processor) where Customer is a processor; Customer is the “data exporter” and Unspool the “data importer”; the optional docking clause in Clause 7 does not apply; under Clause 9, Option 2 (general written authorization) applies, with the notice period in <See id="subprocessors" />; the optional language in Clause 11 does not apply; under Clause 13, the competent supervisory authority is the one that Clause 13 designates for Customer; under Clause 17, the SCCs are governed by the law of Ireland; and under Clause 18, disputes are resolved by the courts of Ireland. Annex I of the SCCs is completed by the introduction of this Addendum (the parties), <See id="details" /> (description of the transfer) and Customer’s location (competent authority); Annex II by <See id="security" />; and Annex III by the providers list referred to in <See id="subprocessors" />.</p>
          <LegalH3>Transfers from the UK</LegalH3>
          <p>For transfers subject to the UK GDPR, the SCCs apply as amended by the UK Addendum, which is incorporated by reference. Table 1 of the UK Addendum is completed with the parties’ details in this Addendum; Table 2 with the modules and options selected above; Table 3 with the information in <See id="details" />, <See id="security" /> and <See id="subprocessors" />; and in Table 4, either party may end the UK Addendum as allowed by its Section 19.</p>
          <LegalH3>Transfers from Switzerland</LegalH3>
          <p>For transfers subject to the Swiss Federal Act on Data Protection, the SCCs apply with these changes: references to the GDPR are to that Act; the competent supervisory authority is the Swiss Federal Data Protection and Information Commissioner; references to “member state” include Switzerland, so that Data Subjects in Switzerland can enforce their rights there; and the SCCs also protect the data of legal entities to the extent that Swiss law still does.</p>
          <LegalH3>Government access</LegalH3>
          <p>If we receive a legally binding request from a public authority for Customer Personal Data, we will, where the law allows, tell Customer promptly and refer the authority to Customer; we will challenge a request we reasonably consider unlawful, and disclose only the minimum required.</p>
        </Section>

        <Section id="requests">
          <LegalSummary>If one of your people asks us to see, fix or delete their Teams data, we pass it to you and help you answer.</LegalSummary>
          <ul>
            <li><strong>Tools.</strong> The Service lets Customer’s Managers remove Members and training documents, and lets Members leave a Team at any time, which helps Customer respond to requests from Data Subjects to access, correct, restrict, object to or erase their data.</li>
            <li><strong>Requests to us.</strong> If we receive a request from a Data Subject that relates to Customer Personal Data, we will, unless the law prohibits it, tell the Data Subject to contact Customer and let Customer know about the request without undue delay. We will not respond to the request ourselves except to confirm it relates to Customer, or as Customer instructs or the law requires.</li>
            <li><strong>Help.</strong> Taking into account the nature of the processing, we will give Customer reasonable assistance, through appropriate technical and organizational measures, to fulfil its obligation to respond to such requests where Customer cannot do so through the Service itself.</li>
          </ul>
        </Section>

        <Section id="assistance">
          <LegalSummary>We help with impact assessments and regulator questions where you need our information.</LegalSummary>
          <p>Taking into account the nature of the processing and the information available to us, we will give Customer reasonable assistance with its data protection impact assessments and prior consultations with Supervisory Authorities that relate to Customer’s use of Unspool for Teams, mainly by providing the information in this Addendum, our Privacy Policy and answers to reasonable written questions. Where the law permits, we may charge a reasonable fee for assistance that goes beyond that.</p>
        </Section>

        <Section id="breach">
          <LegalSummary>If a breach affects your Teams data, we tell you without undue delay and help you deal with it.</LegalSummary>
          <ul>
            <li><strong>Notice.</strong> We will notify Customer without undue delay after becoming aware of a Personal Data Breach, by email to the address of the Manager account that created the affected Team (or another contact Customer gives us in writing).</li>
            <li><strong>Content.</strong> As far as the information is available to us, the notice will describe the nature of the breach, the categories and approximate number of Data Subjects and records concerned, the likely consequences, and the measures we have taken or propose to address the breach and reduce its effects. Where we can’t provide all of this at once, we will provide it in stages without further undue delay.</li>
            <li><strong>Response.</strong> We will take reasonable steps to contain and investigate the breach and to reduce its effects, and give Customer reasonable cooperation so that it can meet any obligation to notify Supervisory Authorities or Data Subjects.</li>
            <li><strong>No admission.</strong> Notifying or responding to a Personal Data Breach is not an acknowledgement by us of any fault or liability. Unsuccessful attempts or activities that do not compromise the security of Customer Personal Data (such as pings, port scans, blocked sign-in attempts or denial-of-service attacks that do not lead to access) are not Personal Data Breaches.</li>
          </ul>
        </Section>

        <Section id="deletion">
          <LegalSummary>You can delete Teams data yourself at any time. When you stop using Teams, we delete what’s left within 30 days, apart from what the law makes us keep.</LegalSummary>
          <ul>
            <li><strong>During use.</strong> Customer’s Managers can remove training documents and Members and delete Teams at any time. A Member’s progress is deleted when the training reels, the document or the Member’s account is deleted.</li>
            <li><strong>At the end.</strong> When Customer stops using Unspool for Teams (because its Manager accounts are deleted, Teams is turned off for Customer, or Customer asks us in writing), we will delete the remaining Customer Personal Data within 30 days, unless Data Protection Laws or other laws require us to keep it. Before that, if Customer asks within those 30 days, we will provide a copy of its Members’ progress records in a commonly used electronic format.</li>
            <li><strong>Backups.</strong> Copies in backups kept by our infrastructure providers are removed when those backups expire on the provider’s schedule. Until then they stay protected by this Addendum and are not used for any other purpose.</li>
            <li><strong>Members’ own accounts.</strong> Deleting Customer Personal Data does not delete Members’ own Unspool accounts or the content they made for themselves, which belong to them under the Terms and our Privacy Policy.</li>
          </ul>
        </Section>

        <Section id="audits">
          <LegalSummary>We answer reasonable questions about how we protect your data, and allow audits where the law requires them.</LegalSummary>
          <ul>
            <li><strong>Information.</strong> We will make available to Customer the information reasonably necessary to demonstrate our compliance with this Addendum and Article 28 of the GDPR. This Addendum and our Privacy Policy are the first source of that information, and we will answer a reasonable written security or privacy questionnaire once a year, or more often after a Personal Data Breach or where a Supervisory Authority requires it.</li>
            <li><strong>Audits.</strong> Where that information is not enough to demonstrate our compliance, or a Supervisory Authority requires it, Customer (or an independent auditor it appoints that is not our competitor and is bound by confidentiality) may audit our compliance with this Addendum. Customer will give us at least 30 days’ written notice and a proposed scope, the audit will take place during normal business hours, will not unreasonably disrupt the Service or give access to other customers’ data, and will take place no more than once in any 12 months unless required by a Supervisory Authority or following a Personal Data Breach. Customer bears its own costs and the auditor’s, and our reasonable costs of supporting an audit beyond one working day.</li>
            <li><strong>Sub-processors.</strong> For our Sub-processors, we may meet these obligations by providing their published certifications, audit reports or security documentation.</li>
            <li><strong>Confidentiality.</strong> All information we provide under this section is our confidential information.</li>
          </ul>
        </Section>

        <Section id="us-law">
          <LegalSummary>Under US state privacy laws like California’s, we are your service provider: we don’t sell or share your Teams data or use it for anything else.</LegalSummary>
          <p>Where the CCPA or another US state privacy law applies to Customer Personal Data, we act as Customer’s “service provider”, “processor” or “contractor”, and:</p>
          <ul>
            <li>Customer discloses Customer Personal Data to us only for the limited and specified business purposes described in <See id="details" />;</li>
            <li>we will not sell or share Customer Personal Data (as those terms are defined in the CCPA), or use it for targeted or cross-context behavioral advertising;</li>
            <li>we will not retain, use or disclose Customer Personal Data for any purpose (including any commercial purpose) other than those business purposes, or outside the direct business relationship between us and Customer, except as the law permits;</li>
            <li>we will not combine Customer Personal Data with personal data we receive from or on behalf of anyone else, or collect from our own interactions with individuals, except as the law permits a service provider to do;</li>
            <li>we will comply with the obligations that apply to us under those laws and provide the same level of privacy protection they require;</li>
            <li>we will tell Customer if we determine that we can no longer meet our obligations under those laws; and</li>
            <li>Customer may, on notice, take reasonable and appropriate steps to stop and remediate unauthorized use of Customer Personal Data, and to make sure we use it in a way that is consistent with Customer’s obligations under those laws.</li>
          </ul>
          <p>We certify that we understand and will comply with these restrictions.</p>
        </Section>

        <Section id="liability">
          <LegalSummary>The limits of liability in the Terms apply to this Addendum, except where the law or the SCCs don’t allow it.</LegalSummary>
          <p>Each party’s liability arising out of or related to this Addendum (including the SCCs, as between the parties) is subject to the exclusions and limitations of liability in the Terms, and the total liability of each party under the Terms and this Addendum together is the single aggregate cap set in the Terms, not a separate cap for each. Nothing in this Addendum limits either party’s liability to Data Subjects under the SCCs, or any liability that cannot be limited under applicable law. Where a separate written agreement for Unspool for Teams sets a different limitation of liability, that limitation applies instead of the one in the Terms.</p>
        </Section>

        <Section id="precedence">
          <LegalSummary>The Clauses win over this Addendum, and this Addendum wins over the Terms, on data protection.</LegalSummary>
          <p>If there is a conflict, the following order of precedence applies, to the extent of the conflict: (1) the SCCs and the UK Addendum, where they apply; (2) this Addendum; (3) any separate written agreement for Unspool for Teams; and (4) the Terms. If a separate written agreement contains its own data processing terms signed by both parties, those terms replace this Addendum for the processing they cover.</p>
        </Section>

        <Section id="term">
          <LegalSummary>This Addendum lasts as long as we process data for you. We may update it, but not to reduce your protection.</LegalSummary>
          <ul>
            <li><strong>Term.</strong> This Addendum stays in effect for as long as we process Customer Personal Data, and ends automatically when all of it has been deleted under <See id="deletion" />. Provisions that by their nature should survive (including <See id="breach" />, <See id="audits" /> and <See id="liability" />) survive its end.</li>
            <li><strong>Changes.</strong> We may update this Addendum to reflect changes in Data Protection Laws, guidance from Supervisory Authorities, new standard clauses or changes to the Service, by publishing a new version on this page with a new effective date. A change will not reduce the overall level of protection for Customer Personal Data. Where the law requires Customer’s agreement to a change, we will ask for it; if Customer doesn’t agree, the previous version continues to apply to Customer until the end of its use of Unspool for Teams.</li>
            <li><strong>Governing law.</strong> Except where the SCCs or Data Protection Laws require otherwise, this Addendum is governed by the law, and disputes are resolved in the forum, set out in the Terms.</li>
            <li><strong>Severability.</strong> If any provision of this Addendum is found invalid or unenforceable, the rest remains in effect, and the provision is changed only as much as needed to make it valid while keeping its intent.</li>
          </ul>
        </Section>

        <Section id="contact">
          <LegalSummary>Questions, objections, requests and notices about this Addendum: hello@unspool.cc.</LegalSummary>
          <p>Unspool is operated from Massachusetts, United States. For anything to do with this Addendum, including questions, objections to Sub-processors, audit requests, notices and requests for a countersigned copy, email <Mail to={CONTACT} />. We send notices to Customer by email to the address of the Manager account that created Customer’s Team, or another contact Customer gives us in writing.</p>
          <p>
            This Addendum should be read together with our <Link href="/terms">Terms of Service</Link> and our <Link href="/privacy">Privacy Policy</Link>.
          </p>
        </Section>
      </article>
    </MarketingPage>
  );
}
