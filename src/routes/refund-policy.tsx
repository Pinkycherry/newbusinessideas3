import { createFileRoute, Link } from "@tanstack/react-router";

import { ContentPage, Section, metaFor } from "@/components/glass-editorial";
import { SELLER_NAME, SELLER_REFUND_POLICY } from "@/lib/bi-plans";
import { useSupportEmail } from "@/lib/live-contact";

// Paid access (2026-12-15): passes are sold by Ethical Founder, whose refund policy applies.
export const Route = createFileRoute("/refund-policy")({
  head: () =>
    metaFor(
      "Refund Policy | BusinessIdea.io",
      "How refunds work for BusinessIdea.io passes, which are sold and billed by Ethical Founder.",
    ),
  component: RefundPage,
});

function RefundPage() {
  const supportEmail = useSupportEmail();
  return (
    <ContentPage
      tone="notice"
      eyebrow="Refund policy"
      title="Refund"
      highlight="policy"
      intro={`BusinessIdea.io passes are sold and billed by ${SELLER_NAME} through ethicalfounder.in. This page explains what that means for refunds.`}
    >
      {/* EDITABLE SECTION START — safe to add, remove, or reorder sections below without breaking routing or data fetching. */}
      <Section heading="Who you pay">
        <p>
          When you buy a Browse Pass, Full Access or Lifetime Access, you pay {SELLER_NAME} on
          ethicalfounder.in through Cashfree. Your bank or UPI statement shows {SELLER_NAME}. The{" "}
          <a href={SELLER_REFUND_POLICY} rel="noopener" className="mo-link font-semibold text-accent">
            {SELLER_NAME} refund and cancellation policy
          </a>{" "}
          is the one that applies to your payment.
        </p>
      </Section>
      <Section heading="When a refund is given">
        <p>
          A pass is a digital product. Your login is created and sent as soon as the payment goes
          through, so payments are final. The exceptions are a duplicate payment for the same order
          and a payment taken without an order being created: in both cases the extra amount is
          refunded to the original payment method.
        </p>
      </Section>
      <Section heading="If your login did not arrive">
        <p>
          That is not a reason to lose your money. Check your spam folder, then write to{" "}
          <a href={`mailto:${supportEmail}`} className="mo-link font-semibold text-accent">
            {supportEmail}
          </a>{" "}
          with your order number and we will send your login again.
        </p>
      </Section>
      <Section heading="Questions">
        <p>
          Write to{" "}
          <a href={`mailto:${supportEmail}`} className="mo-link font-semibold text-accent">
            {supportEmail}
          </a>
          . Our{" "}
          <Link to="/terms" className="mo-link font-semibold text-accent">
            terms of service
          </Link>{" "}
          cover the rest.
        </p>
      </Section>
      {/* EDITABLE SECTION END */}
    </ContentPage>
  );
}
