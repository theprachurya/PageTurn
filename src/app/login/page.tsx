import type { Metadata } from "next";
import {
  EditorialAuthForm,
  EditorialAuthSplit,
} from "@/components/auth/editorial-auth-split";

export const metadata: Metadata = {
  title: "Sign In | PageTurn",
  description:
    "Sign in to your PageTurn reading studio to access your EPUB library, offline cache, and marginalia archive.",
};

export default function LoginPage() {
  return (
    <EditorialAuthSplit
      eyebrow="Return to Your Study"
      title="Sign in to your shelf"
      subtitle="Pick up on the exact sentence across desktop, tablet, and offline editions."
      quote={{
        text: "Books are the treasured wealth of the world and the fit inheritance of generations and nations.",
        author: "Henry David Thoreau",
        source: "Walden",
      }}
    >
      <EditorialAuthForm mode="login" />
    </EditorialAuthSplit>
  );
}
