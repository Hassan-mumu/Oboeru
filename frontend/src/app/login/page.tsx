import AuthSplitLayout from "@/src/features/auth/components/AuthSplitLayout";
import LoginForm from "@/src/features/auth/components/LoginForm";

export default function LoginPage() {
  return (
    <AuthSplitLayout
      panelTitle="Bon retour parmi nous."
      panelDescription="Connectez-vous pour continuer à optimiser votre apprentissage, consulter vos créations et consolider vos connaissances."
      formTitle="Se connecter"
      switchPrompt="Pas de compte ?"
      switchLinkLabel="Créer un compte"
      switchLinkHref="/register"
    >
      <LoginForm />
    </AuthSplitLayout>
  );
}