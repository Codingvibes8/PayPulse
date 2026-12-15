export function getAllowedAdminEmails(): ReadonlySet<string> {
  return new Set(
    (process.env.ALLOWED_ADMIN_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAllowedAdminEmail(email: string | null | undefined): boolean {
  return email ? getAllowedAdminEmails().has(email.trim().toLowerCase()) : false;
}
