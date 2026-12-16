import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — Swift Flow" },
      { name: "description", content: "Read the Swift Flow Terms of Service, transaction limits and account responsibilities." },
      { property: "og:title", content: "Terms of Service — Swift Flow" },
      { property: "og:description", content: "Terms governing the use of Swift Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TermsPage,
});

const sections = [
  ["1. Acceptance of Terms", "By accessing or using Swift Flow (the “Service”), you agree to be bound by these Terms of Service. If you do not agree, please do not use our Service. These terms apply to all visitors, users, and others who access or use the Service."],
  ["2. Description of Service", "Swift Flow is a digital payment platform that enables users to send, receive, and manage money electronically. Services include peer-to-peer transfers, bank withdrawals, scheduled payments, and currency exchange services."],
  ["3. Account Registration", "To use certain features, you must register for an account. You agree to provide accurate, current, and complete information; maintain and promptly update it; keep your credentials secure; accept responsibility for account activity; and notify us immediately of unauthorized use."],
  ["4. Transaction Limits", "Daily transaction limit: $1,000,000 USD. Weekly transaction limit: $10,000,000 USD. Limits reset at 12:00 AM UTC daily and weekly on Monday. Higher limits may be available upon verification."],
  ["5. Fees and Charges", "Certain transactions may incur fees. All applicable fees will be disclosed before you complete a transaction. You agree to pay all fees associated with your use of the Service. Fees are subject to change with reasonable notice."],
  ["6. Prohibited Activities", "You may not use the Service for illegal purposes or money laundering, attempt unauthorized account access, transmit malicious code, engage in fraudulent transactions, violate applicable laws, or impersonate another person or entity."],
  ["7. Account Termination", "We may suspend or terminate an account for violations of these terms, suspected fraudulent activity, or another lawful reason. Upon termination, your right to use the Service immediately ceases."],
  ["8. Limitation of Liability", "Swift Flow shall not be liable for indirect, incidental, special, consequential, or punitive damages resulting from use of the Service. Our total liability shall not exceed fees paid in the twelve months preceding the claim."],
] as const;

function TermsPage() {
  return <article className="mx-auto max-w-3xl"><header className="border-b border-border pb-5"><h1 className="text-2xl font-bold">Terms of Service</h1><p className="mt-1 text-sm text-muted-foreground">Last updated: January 30, 2026</p></header><div className="space-y-7 py-6">{sections.map(([title, body]) => <section key={title}><h2 className="font-semibold">{title}</h2><p className="mt-2 text-sm leading-7 text-muted-foreground">{body}</p></section>)}</div></article>;
}