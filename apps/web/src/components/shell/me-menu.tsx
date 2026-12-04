"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@yousiverse/ui/components/dropdown-menu";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { openTour } from "@/components/tour/tour";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { profilePath } from "@/lib/profile";

type Props = {
  name: string;
  /** Null until the person has chosen one. */
  username: string | null;
  /** Their picture, for `Avatar`. Null for initials. */
  picture: string | null;
};

/** The signed-in person at the foot of the sidebar: their profile, settings, help, look, and way out. */
export function MeMenu({ name, username, picture }: Props) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const isNight = resolvedTheme !== "light";

  async function signOut() {
    // The auth client is loaded only when it is needed, not with every page.
    const { authClient } = await import("@/lib/auth-client");
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="me"
        aria-label={
          name ? `${name}: your profile, settings, and more` : "Your profile, settings, and more"
        }
      >
        <Avatar username={username} name={name} picture={picture} size={34} />
        <span className="me__text">
          <span className="me__name block">{name || "Your account"}</span>
          <span className="me__user block">{username ? `@${username}` : "No username yet"}</span>
        </span>
        <Icon name="more" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start">
        {username && (
          <DropdownMenuItem asChild>
            <Link href={profilePath(username)}>
              <Icon name="user" />
              Your profile
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Icon name="sliders" />
            Settings
          </Link>
        </DropdownMenuItem>
        {/* Help is the tour. It opens after the menu has closed and given focus back to its button. */}
        <DropdownMenuItem onSelect={() => requestAnimationFrame(() => openTour())}>
          <Icon name="help" />
          Help
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setTheme(isNight ? "light" : "dark")}>
          <Icon name={isNight ? "sun" : "moon"} />
          Switch to {isNight ? "day" : "night"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={signOut}>
          <Icon name="logout" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
