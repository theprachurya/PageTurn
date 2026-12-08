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
        text: "A good book is the precious lifeblood of a master spirit, embalmed and treasured up on purpose to a life beyond life.",
        author: "John Milton",
        source: "Areopagitica (1644)",
      }}
    >
      <EditorialAuthForm mode="register" />
    </EditorialAuthSplit>
  );
}
