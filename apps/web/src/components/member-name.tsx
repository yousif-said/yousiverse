import Link from "next/link";
import { profilePath } from "@/lib/profile";

export function MemberName({ username }: { username: string | null }) {
  if (!username) return "A Yousiverse member";
  return (
    <Link href={profilePath(username)} className="who">
      {username}
    </Link>
  );
}
