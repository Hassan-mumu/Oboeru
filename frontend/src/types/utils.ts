export interface PageLoaderProps {
  message?: string;
  fullScreen?: boolean;
}

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  showHomeLink?: boolean;
}

export type AlertVariant = "error" | "success" | "info";

export interface AlertMessageProps {
  variant: AlertVariant;
  message: string;
  className?: string;
}

export type ButtonVariant = "primary" | "secondary" | "outline" | "danger";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  isLoading?: boolean;
  loadingText?: string;
}

export interface CardProps {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}
