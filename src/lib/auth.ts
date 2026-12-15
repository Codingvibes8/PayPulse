import { clerkClient, auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getAllowedAdminEmails } from "@/lib/access-control";

export async function requireDashboardAccess() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const allowedEmails = getAllowedAdminEmails();

  if (allowedEmails.size === 0) {
    redirect("/access-restricted");
  }

  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  const primaryEmail = user.primaryEmailAddress;
  const role = user.publicMetadata.role;

  if (
    !primaryEmail ||
    primaryEmail.verification?.status !== "verified" ||
    !allowedEmails.has(primaryEmail.emailAddress.toLowerCase()) ||
    (role !== undefined && role !== "admin" && role !== "viewer")
  ) {
    redirect("/access-restricted");
  }

  return user;
}

export async function canManageDashboard() {
  const user = await requireDashboardAccess();
  return user.publicMetadata.role !== "viewer";
}
