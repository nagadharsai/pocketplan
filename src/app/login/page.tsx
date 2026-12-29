import { deployProfile, signupsOpen } from "@/lib/profile";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return <LoginForm allowSignup={signupsOpen(deployProfile())} />;
}
