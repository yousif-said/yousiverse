import { ArtColors } from "@/components/media/art-colors";
import { Welcome } from "@/components/people/welcome";
import { Tour } from "@/components/tour/tour";
import { Confirmer } from "@/components/ui/confirm";
import { FirstSave } from "@/components/ui/first-save";
import { Toaster } from "@/components/ui/toast";
import { getSession } from "@/lib/session";
import { CommandPalette } from "./command-palette";
import { PhoneBar } from "./phone-bar";
import { Sidebar } from "./sidebar";
import { SiteFooter } from "./site-footer";
import { getViewer } from "./viewer";

/**
 * What surrounds every page: the sidebar (a drawer opened from a bar along the top on a phone), the content
 * area, the provider credits, and toasts. Someone who is not signed in gets the content and the
 * credits alone.
 */
export async function AppShell({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  if (!viewer) {
    return (
      <>
        <div className="ambient ambient--sky" aria-hidden="true" />
        <main id="main" className="main main--bare" tabIndex={-1}>
          {children}
          <SiteFooter />
        </main>
        <Toaster />
      </>
    );
  }
  // Nothing else is shown until a new person has a name and a username: every page assumes one.
  if (viewer.needsSetup) {
    return (
      <>
        <div className="ambient ambient--sky" aria-hidden="true" />
        <main id="main" className="main" tabIndex={-1}>
          <Welcome />
        </main>
        <Toaster />
      </>
    );
  }

  const session = await getSession();
  return (
    <FirstSave usual={viewer.defaultVisibility}>
      <div className="ambient ambient--sky" aria-hidden="true" />
      <Sidebar viewer={viewer} />
      <PhoneBar />
      <main id="main" className="main" tabIndex={-1}>
        {children}
        <SiteFooter />
      </main>
      <CommandPalette />
      <Confirmer />
      {session && <Tour userId={session.user.id} />}
      <ArtColors />
      <Toaster />
    </FirstSave>
  );
}
