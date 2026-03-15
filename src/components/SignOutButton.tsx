import { signOut } from "@/lib/actions/auth";
import { SubmitButton } from "@/components/form/SubmitButton";

export function SignOutButton() {
  return (
    <form action={signOut}>
      <SubmitButton size="sm" pendingText="..." variant="secondary">
        Se deconnecter
      </SubmitButton>
    </form>
  );
}
