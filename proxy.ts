import { clerkClient, clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getAllowedAdminEmails } from "@/lib/access-control";

export default clerkMiddleware(async (auth, request) => {
  if (!request.nextUrl.pathname.startsWith("/dashboard")) {
    return;
  }

  const { userId } = await auth();

  if (!userId) {
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("redirect_url", request.url);
    return NextResponse.redirect(signInUrl);
  }

  const allowedEmails = getAllowedAdminEmails();

  if (allowedEmails.size === 0) {
    return NextResponse.redirect(new URL("/access-restricted", request.url));
  }

  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  const primaryEmail = user.primaryEmailAddress;

  if (
    !primaryEmail ||
    primaryEmail.verification?.status !== "verified" ||
    !allowedEmails.has(primaryEmail.emailAddress.toLowerCase())
  ) {
    return NextResponse.redirect(new URL("/access-restricted", request.url));
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
