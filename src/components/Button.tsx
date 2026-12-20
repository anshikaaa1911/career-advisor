import Link from "next/link";
import type { ButtonHTMLAttributes, MouseEventHandler, ReactNode } from "react";

type ButtonBaseProps = {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger";
  size?: "md" | "lg";
  className?: string;
};

type ButtonProps = ButtonBaseProps & {
  href?: string;
  type?: ButtonHTMLAttributes<HTMLButtonElement>["type"];
  disabled?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
};

const variantClasses = {
  primary: "bg-[#FFD6E0] text-[#173b34] hover:bg-[#EFA3B8]",
  secondary: "bg-[#fffaf6] text-[#2f3544] ring-1 ring-inset ring-[#eadff2] hover:bg-[#f7f0ff]",
  danger: "bg-[#EF4444] text-[#5b2027] hover:bg-[#F87171]",
};

const sizeClasses = {
  md: "px-5 py-3 text-base",
  lg: "px-7 py-4 text-lg",
};

export default function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  href,
  type = "button",
  disabled,
  onClick,
}: ButtonProps) {
  const classes = [
    "inline-flex min-h-12 items-center justify-center rounded-[8px] font-bold transition focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#8fb8ff]",
    variantClasses[variant],
    sizeClasses[size],
    className,
  ].join(" ");

  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button className={classes} type={type} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}
