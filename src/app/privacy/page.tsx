import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ShieldCheck, AlertTriangle, ArrowLeft } from "lucide-react";
import { SiteNav } from "@/components/SiteNav";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "FixSolution Privacy Policy Draft: data collection, AI and service providers, retention, security safeguards, DPDP Act 2023 notes, and user privacy rights.",
};

const RETENTION_ROWS = [
  {
    type: "Unsubmitted draft case",
    treatment: "User can delete; auto-expiry should be considered",
    period: "[SET PERIOD]",
  },
  {
    type: "Submitted-by-user case notes",
    treatment: "Retain only while case history/follow-up is requested",
    period: "[SET PERIOD]",
  },
  {
    type: "Raw uploaded evidence",
    treatment: "Private storage; delete when no longer needed",
    period: "[SET PERIOD]",
  },
  {
    type: "Precise location",
    treatment: "Avoid storing unless essential; minimize precision and duration",
    period: "[SET PERIOD]",
  },
  {
    type: "Women's Safety live-location session",
    treatment: "Ephemeral, off by default; auto-delete after session/short documented period",
    period: "[SET PERIOD]",
  },
  {
    type: "Trusted-contact details",
    treatment: "Retain only while enabled; remove on request",
    period: "[SET PERIOD]",
  },
  {
    type: "AI prompts/provider logs",
    treatment: "Redact personal details; configure provider retention",
    period: "[SET PERIOD]",
  },
  {
    type: "Security/audit logs",
    treatment: "Minimal, access-controlled and time-limited",
    period: "[SET PERIOD]",
  },
  {
    type: "Backups",
    treatment: "Define deletion propagation and backup expiry",
    period: "[SET PERIOD]",
  },
] as const;

const PUBLICATION_CHECKLIST = [
  "Insert correct legal entity and contact details.",
  "Map every field collected by the deployed application.",
  "Map all AI, hosting, map, geocoding, analytics, email/SMS and storage vendors.",
  "Confirm provider data retention and training settings.",
  "Decide and implement actual retention periods.",
  "Implement account/case/evidence deletion and backup expiry process.",
  "Test location off-by-default and stop-sharing behaviour.",
  "Add separate consent for optional research/model training (default off).",
  "Add privacy request and grievance process.",
  "Complete child-safety review.",
  "Obtain Indian legal review.",
  "Publish only after all placeholders are removed and the implementation matches this notice.",
] as const;

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-bg text-ink">
      <Suspense fallback={<div className="h-14 border-b border-line bg-bg/55 sm:h-16" />}>
        <SiteNav />
      </Suspense>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/?view=workspace"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"
          >
            <ArrowLeft aria-hidden size={14} />
            Back to Workspace
          </Link>
          <span className="tag tag-amber">Draft for legal &amp; product review</span>
        </div>

        <header className="card p-6 sm:p-8">
          <div className="eyebrow mb-2 flex items-center gap-2">
            <ShieldCheck aria-hidden size={14} className="text-teal" />
            Privacy &amp; Data Protection
          </div>
          <h1 className="m-0 font-display text-3xl tracking-tight text-ink sm:text-4xl">
            FixSolution — Privacy Policy Draft
          </h1>
          <dl className="mt-5 grid gap-2 text-[13px] text-soft sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-ink">Document status</dt>
              <dd>Draft for legal and product review; not approved for publication</dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Draft date</dt>
              <dd>26 December 2026</dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Product</dt>
              <dd>FixSolution</dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Effective date</dt>
              <dd className="font-mono text-[12px]">[INSERT ONLY AFTER APPROVAL]</dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Operator / legal entity</dt>
              <dd className="font-mono text-[12px]">[INSERT REGISTERED LEGAL ENTITY NAME]</dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Registered address</dt>
              <dd className="font-mono text-[12px]">[INSERT ADDRESS]</dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Privacy contact</dt>
              <dd className="font-mono text-[12px]">[INSERT EMAIL]</dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Grievance contact</dt>
              <dd className="font-mono text-[12px]">[INSERT NAME/ROLE/EMAIL/POSTAL ADDRESS]</dd>
            </div>
          </dl>

          <div
            role="note"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber/40 bg-[var(--amber-soft)] px-4 py-3 text-[13px] leading-relaxed text-ink"
          >
            <AlertTriangle aria-hidden size={16} className="mt-0.5 shrink-0 text-amber" />
            <p className="m-0">
              <strong>Do not publish this draft with placeholders.</strong> This document must be checked against the
              actual product data flows, vendors, retention settings, security implementation and laws in force at launch.
              Obtain review from an Indian privacy lawyer.
            </p>
          </div>
        </header>

        <div className="mt-6 space-y-5 text-[14px] leading-relaxed text-soft">
          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">1. Who we are</h2>
            <p className="mt-3">
              FixSolution is an AI-assisted information and problem-navigation service. It may help users understand
              civic/public-service problems, interpret packaged-food labels, find official food-safety complaint channels,
              access women&apos;s safety information, prepare factual reports and manage user-controlled follow-ups.
            </p>
            <p className="mt-2.5">
              FixSolution is not a government department, police/emergency service, law firm, medical provider,
              food-testing laboratory or official complaint portal unless a specific relationship is separately and
              explicitly disclosed.
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>Legal name: <strong className="font-mono text-[12.5px] text-ink">[INSERT]</strong></li>
              <li>Address: <strong className="font-mono text-[12.5px] text-ink">[INSERT]</strong></li>
              <li>Privacy contact: <strong className="font-mono text-[12.5px] text-ink">[INSERT]</strong></li>
              <li>Grievance contact: <strong className="font-mono text-[12.5px] text-ink">[INSERT]</strong></li>
            </ul>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">2. Information we may collect</h2>
            <p className="mt-3">We aim to collect only information needed for the feature the user chooses.</p>

            <h3 className="mt-4 text-[15px] font-semibold text-ink">2.1 Information a user submits</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Description of the problem or question.</li>
              <li>Category, date, time and relevant factual details.</li>
              <li>Photographs, screenshots, receipts, product labels or documents the user chooses to upload.</li>
              <li>Product name, batch/lot, outlet and label information for FoodSafe.</li>
              <li>Incident notes and evidence the user chooses to save.</li>
              <li>Language and accessibility preferences.</li>
            </ul>

            <h3 className="mt-4 text-[15px] font-semibold text-ink">2.2 Location and safety information</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Approximate or precise device location, only after the relevant permission and user action.</li>
              <li>Typed address or map pin.</li>
              <li>Optional trip/session start and end information.</li>
              <li>Optional live location shared with trusted contacts selected by the user.</li>
            </ul>
            <p className="mt-2.5">
              Location sharing must be off by default. Users must be able to stop sharing. The exact permissions,
              recipients, retention period and technical behaviour must be explained before activation.
            </p>

            <h3 className="mt-4 text-[15px] font-semibold text-ink">2.3 Account and contact information</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Email address, phone number or sign-in identifier, if accounts or notifications are enabled.</li>
              <li>Trusted-contact information entered by the user, if the safety feature is used.</li>
              <li>Case reference numbers supplied by the user.</li>
            </ul>

            <h3 className="mt-4 text-[15px] font-semibold text-ink">2.4 Technical information</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Device/browser type, operating system, language, application version and security logs.</li>
              <li>IP address and request metadata where needed for security and service operation.</li>
              <li>Error reports and performance metrics.</li>
            </ul>
            <p className="mt-2.5 font-medium text-ink">
              Do not collect Aadhaar numbers, financial credentials, unrelated medical details or unrelated sensitive
              information for general complaint assistance.
            </p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">3. Why we use the information</h2>
            <p className="mt-3">Depending on the feature selected, information may be used to:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Understand and classify a user-described issue.</li>
              <li>Extract visible text from an uploaded image or document.</li>
              <li>Explain a food label and look up additive information in a maintained reference dataset.</li>
              <li>Retrieve potentially relevant laws, official procedures and authority information.</li>
              <li>Identify missing facts and ask follow-up questions.</li>
              <li>Prepare a draft report, complaint, evidence checklist or safety plan.</li>
              <li>Save a case and show its history.</li>
              <li>Create reminders the user requests.</li>
              <li>Operate an opt-in trip check-in or trusted-contact sharing feature.</li>
              <li>Protect the service, prevent abuse, debug errors and meet applicable legal obligations.</li>
              <li>Respond to privacy requests and security incidents.</li>
            </ul>
            <p className="mt-3 font-medium text-ink">
              We must not use a user&apos;s personal incident, exact location or safety-session data to train AI models by
              default.
            </p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">4. AI providers and service providers</h2>
            <p className="mt-3">
              FixSolution may use third-party providers for AI inference, hosting, database, private file storage,
              geocoding, maps, email/SMS or background jobs.
            </p>
            <p className="mt-2.5">
              Before launch, publish a current vendor list or a clear description of provider categories, including:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Provider name and service.</li>
              <li>Data fields sent to that provider.</li>
              <li>Purpose of processing.</li>
              <li>Hosting/processing locations where known.</li>
              <li>Retention and model-training settings.</li>
              <li>Relevant contractual and security safeguards.</li>
            </ul>
            <p className="mt-2.5">
              The application should send only the minimum data necessary for the requested operation. Do not send raw
              women&apos;s safety evidence or precise location to a provider unless the feature needs it and the user has
              been clearly informed.
            </p>
            <p className="mt-2.5">
              <strong className="text-ink">Vendor list to complete before launch:</strong>{" "}
              <span className="font-mono text-[12.5px] text-ink">
                [INSERT PROVIDERS, PURPOSES, DATA FIELDS, COUNTRIES/REGIONS, RETENTION AND CONTRACTUAL CONTROLS]
              </span>
              .
            </p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">5. When information is shared</h2>
            <p className="mt-3">
              FixSolution does not automatically submit complaints or automatically contact government officials merely
              because a user created a case.
            </p>
            <p className="mt-2.5">Information may be shared:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>With a selected service provider to perform the function requested by the user.</li>
              <li>When the user deliberately opens, copies or shares a draft with an official portal or recipient.</li>
              <li>With a trusted contact only after the user explicitly selects that contact and activates sharing.</li>
              <li>Where disclosure is required by a valid legal obligation, after appropriate review.</li>
              <li>To protect the service and users where permitted by applicable law, using the minimum necessary information.</li>
            </ul>
            <p className="mt-2.5">
              The user should be shown exactly what information will be shared and with whom before an external sharing
              action. FixSolution must not sell personal data or use sensitive incident information for behavioural
              advertising.
            </p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">6. Legal information and user-generated claims</h2>
            <p className="mt-3">
              FixSolution may provide AI-generated summaries of potentially relevant laws or official processes. These
              are informational suggestions based on information supplied by the user and sources identified in the
              product. They are not a legal opinion or a determination that an offence occurred.
            </p>
            <p className="mt-2.5">
              A user&apos;s report may contain allegations about another person or organisation. FixSolution should label
              these as user-reported allegations and must not publish or amplify them as proven facts.
            </p>
            <p className="mt-2.5">
              The user is responsible for reviewing a draft before choosing to share it. This does not remove
              FixSolution&apos;s own obligations to operate lawfully, secure information, correct service errors and avoid
              misleading representations.
            </p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">7. FoodSafe limitations</h2>
            <p className="mt-3">
              FoodSafe may extract visible food-label text and explain ingredients or additive identifiers using its
              maintained reference sources.
            </p>
            <p className="mt-2.5">
              FoodSafe cannot prove from a photograph or label scan that food is adulterated, contaminated, authentic,
              safe to consume or medically suitable for a person. Laboratory testing and/or official inspection may be
              required.
            </p>
            <p className="mt-2.5">
              The system may make OCR or interpretation errors. Users should check the extracted product name,
              ingredient, additive code, food category, quantity and date details against the physical package and
              current official material.
            </p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">8. Women&apos;s Safety Companion limitations</h2>
            <p className="mt-3">
              The Women&apos;s Safety Companion may display emergency information and support user-controlled check-ins
              or location sharing. It is not an emergency response centre and does not guarantee that a phone call
              connects, a message is delivered, a contact responds or emergency services arrive.
            </p>
            <p className="mt-2.5">
              Location accuracy and service availability can be affected by device permissions, GPS, network access,
              battery, operating-system limits and third-party services.
            </p>
            <p className="mt-2.5">
              Users should contact emergency services directly in an emergency. FixSolution must not delay emergency
              contact in order to collect information or complete an AI workflow.
            </p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">9. Data retention and deletion</h2>
            <p className="mt-3">
              We retain information only for the period necessary for the disclosed purpose, security, legal obligations
              and dispute handling.
            </p>
            <p className="mt-2 font-medium text-ink">
              The operator must configure and insert actual retention periods before publication. Do not leave these as
              an internal assumption.
            </p>
            <div className="mt-4 overflow-x-auto rounded-xl border border-line">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead className="bg-surface2 text-ink">
                  <tr>
                    <th className="border-b border-line px-3.5 py-2.5 font-semibold">Data type</th>
                    <th className="border-b border-line px-3.5 py-2.5 font-semibold">Proposed product treatment</th>
                    <th className="border-b border-line px-3.5 py-2.5 font-semibold">Actual retention period</th>
                  </tr>
                </thead>
                <tbody>
                  {RETENTION_ROWS.map((row) => (
                    <tr key={row.type} className="border-b border-line last:border-b-0">
                      <td className="px-3.5 py-2.5 font-medium text-ink">{row.type}</td>
                      <td className="px-3.5 py-2.5">{row.treatment}</td>
                      <td className="px-3.5 py-2.5 font-mono text-[12px] text-amber">{row.period}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3">
              A deletion request may take time to propagate through protected backups, subject to applicable law. The
              exact process and timeline must be published after implementation and legal review.
            </p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">10. Security safeguards</h2>
            <p className="mt-3">
              FixSolution intends to use safeguards appropriate to the sensitivity of the information, including:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>HTTPS/TLS for data in transit.</li>
              <li>Managed encryption at rest for databases and object storage.</li>
              <li>Role-based and least-privilege access.</li>
              <li>Private object storage and expiring download links.</li>
              <li>Secure session management and authorization checks.</li>
              <li>Rate limits and upload type/size restrictions.</li>
              <li>Secrets stored only on the server.</li>
              <li>Redaction of personal data from logs and analytics.</li>
              <li>Access logging and periodic permission review.</li>
              <li>Backups, recovery testing and incident response.</li>
              <li>Vendor review and appropriate data-processing terms.</li>
            </ul>
            <p className="mt-3">
              No online service can promise absolute security. The operator must keep this section aligned with controls
              actually implemented.
            </p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">11. User choices and privacy requests</h2>
            <p className="mt-3">Subject to applicable law and the service&apos;s technical limits, users may be able to:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Review or correct information they submitted.</li>
              <li>Withdraw a permission or consent for future processing.</li>
              <li>Stop location sharing.</li>
              <li>Delete a draft or request deletion of a case and associated evidence.</li>
              <li>Request information about processing.</li>
              <li>Raise a privacy complaint with the designated contact.</li>
            </ul>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>Privacy request URL: <span className="font-mono text-[12.5px] text-ink">[INSERT]</span></li>
              <li>Email: <span className="font-mono text-[12.5px] text-ink">[INSERT]</span></li>
              <li>Grievance contact: <span className="font-mono text-[12.5px] text-ink">[INSERT]</span></li>
              <li>Expected acknowledgement/response process: <span className="font-mono text-[12.5px] text-ink">[INSERT AFTER LEGAL REVIEW]</span></li>
            </ul>
            <p className="mt-2.5">
              Withdrawing consent does not necessarily undo processing already lawfully completed or records that must be
              retained under applicable law. Explain the consequences before the user withdraws a permission that is
              necessary for a feature.
            </p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">12. Children and vulnerable users</h2>
            <p className="mt-3">
              The operator must decide, with legal advice, whether the service is restricted to adults or supports minors
              with suitable safeguards.
            </p>
            <p className="mt-2.5">
              Do not collect children&apos;s personal data or process a child&apos;s safety report through an ordinary
              adult workflow without a reviewed child-safeguarding and legal process. An emergency information screen
              should not require the child to create an account.
            </p>
            <p className="mt-2.5">
              Where applicable law requires verifiable parental/guardian consent or other safeguards, implement them
              before processing.
            </p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">13. Cookies and analytics</h2>
            <p className="mt-3">List all cookies, local storage items, analytics tools and tracking technologies before launch.</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Essential cookies: <span className="font-mono text-[12.5px] text-ink">[LIST]</span></li>
              <li>Analytics/diagnostics: <span className="font-mono text-[12.5px] text-ink">[LIST]</span></li>
              <li>Advertising: <span className="font-mono text-[12.5px] text-ink">[STATE NONE OR DESCRIBE]</span></li>
              <li>Cookie controls: <span className="font-mono text-[12.5px] text-ink">[INSERT]</span></li>
            </ul>
            <p className="mt-2.5">Do not use sensitive case content or precise location for ad targeting.</p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">14. International processing</h2>
            <p className="mt-3">
              List countries/regions where personal data may be processed or stored by the operator and vendors, after
              reviewing applicable law and vendor contracts.
            </p>
            <p className="mt-2.5">
              <strong className="text-ink">Locations and safeguards:</strong>{" "}
              <span className="font-mono text-[12.5px] text-ink">[INSERT AFTER VENDOR REVIEW]</span>.
            </p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">15. Changes to this policy</h2>
            <p className="mt-3">
              We may update this policy when the service, vendors, laws or practices change. The revised version will
              show its effective date. Where required, users will be notified or asked for renewed consent.
            </p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">16. Contact and grievance redressal</h2>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>Operator: <span className="font-mono text-[12.5px] text-ink">[INSERT LEGAL ENTITY]</span></li>
              <li>Postal address: <span className="font-mono text-[12.5px] text-ink">[INSERT]</span></li>
              <li>Privacy contact: <span className="font-mono text-[12.5px] text-ink">[INSERT]</span></li>
              <li>Grievance contact: <span className="font-mono text-[12.5px] text-ink">[INSERT]</span></li>
              <li>Response procedure: <span className="font-mono text-[12.5px] text-ink">[INSERT]</span></li>
            </ul>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">17. Important legal and operational note</h2>
            <p className="mt-3">
              This policy is a draft, not a legal compliance certificate. The Digital Personal Data Protection Act, 2023
              and Digital Personal Data Protection Rules, 2025 have phased commencement provisions. The operator must
              check the provisions and rules actually in force on the launch date and prepare for scheduled commencement
              of later provisions.
            </p>
            <p className="mt-2.5">
              The policy does not guarantee that the operator has no legal responsibility. A privacy notice cannot excuse
              unlawful processing, poor security, negligent advice, misleading claims or failure to meet statutory
              duties. Obtain review by qualified Indian counsel and verify every statement against the live product
              before publication.
            </p>
          </section>

          <section className="card p-6">
            <h2 className="m-0 text-[18px] font-semibold text-ink">Publication checklist</h2>
            <ul className="mt-3 space-y-2">
              {PUBLICATION_CHECKLIST.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    disabled
                    aria-label={item}
                    className="mt-1 h-4 w-4 shrink-0 rounded border-line"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
