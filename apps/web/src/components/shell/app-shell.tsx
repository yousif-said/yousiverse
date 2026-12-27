import { ArtColors } from "@/components/media/art-colors";
import { Welcome } from "@/components/people/welcome";
import { Tour } from "@/components/tour/tour";
import { Confirmer } from "@/components/ui/confirm";
import { FirstSave } from "@/components/ui/first-save";
import { FoldedSections } from "@/components/ui/folded";
import { Toaster } from "@/components/ui/toast";
import { getSession } from "@/lib/session";
import { CommandPalette } from "./command-palette";
import { HoverPreload } from "./hover-preload";
import { PhoneBar } from "./phone-bar";
import { Sidebar } from "./sidebar";
import { SiteFooter } from "./site-footer";
import { getMe, getViewer } from "./viewer";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  if (!me) {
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
  if (me.needsSetup) {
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
  const viewer = getViewer();
  return (
    <FirstSave usual={me.defaultVisibility}>
      <div className="ambient ambient--sky" aria-hidden="true" />
      <FoldedSections initial={me.collapsed}>
        <Sidebar me={me} viewer={viewer} />
        <PhoneBar />
        <main id="main" className="main" tabIndex={-1}>
          {children}
          <SiteFooter />
        </main>
      </FoldedSections>
      <CommandPalette />
      <Confirmer />
      {session && <Tour userId={session.user.id} />}
      <ArtColors />
      <HoverPreload />
      <Toaster />
    </FirstSave>
  );
}
