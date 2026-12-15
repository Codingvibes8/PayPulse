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

  if (
    !primaryEmail ||
    primaryEmail.verification?.status !== "verified" ||
    !allowedEmails.has(primaryEmail.emailAddress.toLowerCase())
  ) {
    redirect("/access-restricted");
  }

  return user;
}
