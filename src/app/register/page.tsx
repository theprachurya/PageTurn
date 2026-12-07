import type { Metadata } from "next";
import {
  EditorialAuthForm,
  EditorialAuthSplit,
} from "@/components/auth/editorial-auth-split";

export const metadata: Metadata = {
  title: "Create Account | PageTurn",
  description:
    "Create your PageTurn account to build a quiet, offline-capable EPUB library with portable marginalia.",
};

export default function RegisterPage() {
  return (
    <EditorialAuthSplit
      eyebrow="Open a New Ledger"
      title="Create your study"
      subtitle="Build a personal EPUB library with offline storage, focus sessions, and portable Markdown notes."
      quote={{
        text: "White space is not absence; it is the hinge on which attention turns.",
        author: "Henrik Lind",
        source: "Notes on Paper & Proportion",
      }}
    >
      <EditorialAuthForm mode="register" />
    </EditorialAuthSplit>
  );
}
