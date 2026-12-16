"use client";

import { useClerk } from "@clerk/nextjs";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SignOutButton({
  label = "Sign out and switch account",
  variant = "outline",
  className,
}: {
  label?: string;
  variant?: "default" | "outline" | "secondary" | "ghost" | "destructive";
  className?: string;
}) {
  const { signOut } = useClerk();

  return (
    <Button
      type="button"
      variant={variant}
      className={className}
      onClick={() => void signOut({ redirectUrl: "/sign-in" })}
    >
      <LogOut aria-hidden="true" className="size-4" />
      {label}
    </Button>
  );
}
