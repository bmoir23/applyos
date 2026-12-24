import Link from "next/link";
import { Show, SignInButton, SignUpButton } from "@clerk/nextjs";

import { Button } from "@/components/ui/button";
import { isClerkBrowserEnabled } from "@/lib/clerk-browser";

export function MarketingHeader() {
  const clerkEnabled = isClerkBrowserEnabled();

  return (
    <header className="flex h-16 items-center justify-between px-6 md:px-10">
      <Link href="/" className="text-lg font-semibold tracking-tight">
        ApplyOS
      </Link>
      <nav className="hidden items-center gap-4 text-sm text-muted-foreground sm:flex">
        <Link href="/heatmap" className="hover:text-foreground">
          Hiring heatmap
        </Link>
      </nav>
      <div className="flex items-center gap-2">
        {clerkEnabled ? (
          <>
            <Show when="signed-out">
              <SignInButton mode="modal">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </SignInButton>
              <SignUpButton mode="modal">
                <Button size="sm">Get started</Button>
              </SignUpButton>
            </Show>
            <Show when="signed-in">
              <Button
                nativeButton={false}
                render={<Link href="/dashboard" />}
                size="sm"
              >
                Open dashboard
              </Button>
            </Show>
          </>
        ) : (
          <>
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href="/sign-in" />}
            >
              Sign in
            </Button>
            <Button nativeButton={false} render={<Link href="/sign-up" />} size="sm">
              Get started
            </Button>
          </>
        )}
      </div>
    </header>
  );
}
