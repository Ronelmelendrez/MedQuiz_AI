import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/features/legal";

export const metadata: Metadata = {
  title: "Privacy | MedQuiz AI",
  description:
    "Learn how MedQuiz AI handles account information, study materials, and AI processing.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      currentPage="privacy"
      eyebrow="Privacy notice"
      title="Your study data, explained"
      description="This notice describes the information MedQuiz AI processes to provide its private medical-study workspace."
    >
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm leading-6">
        <strong className="font-semibold text-foreground">
          Please do not upload patient-identifiable health information,
        </strong>{" "}
        clinical records, or confidential material you are not authorized to
        use.
      </div>

      <LegalSection title="Information the service handles">
        <p>
          MedQuiz AI processes the information needed to run your account and
          study workspace, including:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Account information used by sign-in, such as your email address and
            authentication session.
          </li>
          <li>
            Profile preferences, including your school year, selected study
            subjects, and default quiz source mode.
          </li>
          <li>
            Uploaded PDF, DOCX, and PPTX study files, their file details,
            extracted text, outlines, chunks, and search embeddings.
          </li>
          <li>
            Quiz settings, AI-generated questions and explanations, exam
            sessions, answers, scores, and question reports.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="How information is used">
        <p>
          Information is used to authenticate you, store and organize your
          materials, extract topics, generate and validate practice questions,
          save your quiz progress, and show results and study history.
        </p>
        <p>
          Your materials and questions are scoped to your account and are not
          made available to other users by the app.
        </p>
      </LegalSection>

      <LegalSection title="AI processing and service providers">
        <p>
          To extract outlines or generate questions, relevant extracted study
          text and quiz settings may be sent from the server to the AI provider
          configured for this service. Passwords and authentication credentials
          are not included in those AI requests.
        </p>
        <p>
          The AI provider is determined by the service configuration. Its own
          terms, security practices, and data-retention policies apply to
          information it receives. Deleting content in MedQuiz AI cannot delete
          a copy retained independently by that provider.
        </p>
        <p>
          Supabase provides the app’s authentication, database, and private file
          storage. Account-scoped access controls are used to restrict access to
          study data.
        </p>
      </LegalSection>

      <LegalSection title="Cookies and account security">
        <p>
          Necessary authentication cookies keep your sign-in session active. The
          app uses account-scoped database and storage access controls to limit
          access to your materials and study records.
        </p>
        <p>
          Keep your sign-in credentials private and use only materials you are
          authorized to upload.
        </p>
      </LegalSection>

      <LegalSection title="Retention and deletion">
        <p>
          Study data is retained in your workspace until you remove it or delete
          your account. Settings provides controls to delete an individual
          source file, all study data while keeping your account, or your
          account and associated data.
        </p>
        <p>
          When an individual source is deleted, its stored file, outline,
          extracted content, and question text, choices, explanations, and
          citations derived from it are removed. A minimal question record is
          retained so completed exam scores and topic accuracy remain intact;
          related question reports are deleted.
        </p>
        <p>
          Deleted information may remain in backups until those backups expire
          under their normal retention schedule. AI-provider retention is
          governed separately by that provider’s policies.
        </p>
      </LegalSection>

      <LegalSection title="Privacy questions">
        <p>
          Use the privacy controls in Settings to manage or delete your data. If
          you have a question about this notice, contact the administrator who
          provided access to MedQuiz AI.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
