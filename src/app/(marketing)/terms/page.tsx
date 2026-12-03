import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/features/legal";

export const metadata: Metadata = {
  title: "Terms | MedQuiz AI",
  description:
    "Read the terms for using MedQuiz AI as an AI-powered medical study practice tool.",
};

export default function TermsPage() {
  return (
    <LegalPage
      currentPage="terms"
      eyebrow="Terms of use"
      title="Use MedQuiz AI for study practice"
      description="These terms explain the intended use of the service and your responsibilities when you upload study materials."
    >
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm leading-6">
        <strong className="font-semibold text-foreground">
          MedQuiz AI is an independent practice tool.
        </strong>{" "}
        It is not an official board examination, does not reproduce or guarantee
        any official exam, and is not medical advice.
      </div>

      <LegalSection title="Educational use only">
        <p>
          MedQuiz AI helps you make practice questions from study materials. It
          is for education and self-study, not for diagnosis, treatment,
          clinical decision-making, emergencies, or patient care. Do not rely on
          it as a substitute for professional judgment or authoritative
          references.
        </p>
        <p>
          The service is not affiliated with or endorsed by a medical licensing
          board, examination provider, school, or professional organization.
        </p>
      </LegalSection>

      <LegalSection title="AI-generated content">
        <p>
          Questions, outlines, explanations, and other outputs may be
          inaccurate, incomplete, outdated, or unclear. Source citations can
          help you check an answer, but they do not guarantee that generated
          content is correct. Verify important information against your original
          materials and trusted references, and report questions that appear
          incorrect.
        </p>
      </LegalSection>

      <LegalSection title="Materials you upload">
        <p>
          You are responsible for ensuring that you have permission to upload
          and use each file. Do not upload patient-identifiable health
          information, confidential clinical records, or material that you are
          not authorized to share with the service and its configured
          processors.
        </p>
        <p>
          You retain your rights to your materials. By uploading them, you
          authorize MedQuiz AI to store and process them, including sending
          relevant extracted text to the configured AI provider, only as needed
          to provide the study features you request.
        </p>
      </LegalSection>

      <LegalSection title="Your account and acceptable use">
        <p>
          Keep your account credentials secure and use your own account. Do not
          attempt to access another user’s materials or account, interfere with
          the service, or use the service in a way that violates law or another
          person’s rights.
        </p>
      </LegalSection>

      <LegalSection title="Third-party services and deletion">
        <p>
          The service relies on Supabase for authentication, database, and
          storage, and on the AI provider selected by the service operator for
          AI features. Use of those components is also subject to the applicable
          provider terms and privacy policies.
        </p>
        <p>
          You can remove a source file, delete all study data, or request
          account deletion from Settings. Backups may expire on their own
          schedule, and data already received by an AI provider is subject to
          that provider’s retention policies. See the{" "}
          <Link
            href="/privacy"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Privacy Notice
          </Link>{" "}
          for details.
        </p>
      </LegalSection>

      <LegalSection title="Changes and questions">
        <p>
          These terms may be updated as the service changes. The date at the top
          of this page identifies the latest revision. For questions, contact
          the administrator who provided access to MedQuiz AI.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
