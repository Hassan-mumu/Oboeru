import AuthSplitLayout from "@/src/features/auth/components/AuthSplitLayout";
import RegisterForm from "@/src/features/auth/components/RegisterForm";

export default function RegisterPage() {
  return (
    <AuthSplitLayout
      panelTitle="Optimisez votre apprentissage avec Oboeru"
      panelDescription="Générez vos supports d'apprentissage, organisez vos fichiers de révision et analysez votre rétention de mémoire (TMR) pour des progrès rapides."
      formTitle="Créez un compte"
      switchPrompt="Déjà un compte ?"
      switchLinkLabel="Se connecter"
      switchLinkHref="/login"
    >
      {/* Le bouton Google SSO hors scope pour le moment */}
      <RegisterForm />
    </AuthSplitLayout>
  );
}