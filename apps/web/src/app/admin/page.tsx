import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Thumb } from "@/components/media/artwork";
import { TestErrorReport } from "@/components/safety/test-error-report";
import { getMe } from "@/components/shell/viewer";
import { Avatar } from "@/components/ui/avatar";
import { Icon, type IconName } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { pluralize } from "@/lib/format";
import { SUBJECTS } from "@/lib/reports";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Moderation" };

const FACES_SHOWN = 6;
const TITLES_SHOWN = 4;

type Job = {
  href: string;
  icon: IconName;
  title: string;
  what: string;
  count: number;
  counted: string;
  waits?: boolean;
  glimpse?: React.ReactNode;
};

type Face = { username: string; name: string; picture?: string | null };

function Faces({ people }: { people: Face[] }) {
  return people
    .slice(0, FACES_SHOWN)
    .map((person) => (
      <Avatar
        key={person.username}
        username={person.username}
        name={person.name}
        picture={person.picture}
        title={person.name}
        size={40}
      />
    ));
}

function JobTile({ job }: { job: Job }) {
  return (
    <li>
      <Link className="job" href={job.href}>
        <span className="job__head">
          <Icon name={job.icon} />
          <span className="job__title">{job.title}</span>
          <Icon name="arrow-r" size="sm" />
        </span>
        <span className="job__count" data-waits={job.waits && job.count > 0 ? "" : undefined}>
          <b>{job.count.toLocaleString("en-US")}</b> {job.counted}
        </span>
        <span className="job__what">{job.what}</span>
        <span className="job__glimpse" aria-hidden="true">
          {job.glimpse}
        </span>
      </Link>
    </li>
  );
}

export default async function ModerationPage() {
  await requireSession("/admin");
  const me = await getMe();
  if (!me?.isReviewer) notFound();

  const queryClient = getQueryClient();
  const [{ pending, pendingCount }, creators, reported, openReports, reviewers] = await Promise.all(
    [
      queryClient.fetchQuery(trpc.links.suggestions.queryOptions()),
      queryClient.fetchQuery(trpc.creators.featured.queryOptions()),
      queryClient.fetchQuery(trpc.safety.reports.queryOptions({ view: "open" })),
      queryClient.fetchQuery(trpc.safety.openReports.queryOptions()),
      me.isOwner ? queryClient.fetchQuery(trpc.safety.reviewers.queryOptions()) : null,
    ],
  );
  const suggested = [
    ...new Map(pending.map(({ title }) => [`${title.type}:${title.providerId}`, title])).values(),
  ];
  const waiting = [
    openReports > 0 && pluralize(openReports, "report"),
    pendingCount > 0 && pluralize(pendingCount, "link suggestion"),
  ].filter(Boolean);

  const jobs: Job[] = [
    {
      href: "/admin/reports",
      icon: "shield",
      title: "Handle reports",
      what: "Keep or remove what was reported, or suspend a user",
      count: openReports,
      counted: openReports === 1 ? "open report" : "open reports",
      waits: true,
      glimpse: [...new Set(reported.map(({ subject }) => subject))].map((subject) => (
        <span key={subject} className="chip">
          <Icon name={SUBJECTS[subject].icon} size="sm" />
          {SUBJECTS[subject].name}
        </span>
      )),
    },
    {
      href: "/admin/links",
      icon: "orbit",
      title: "Check Youniverse links",
      what: "Approve or reject suggested links, or link two titles yourself",
      count: pendingCount,
      counted: pendingCount === 1 ? "suggestion waiting" : "suggestions waiting",
      waits: true,
      glimpse: suggested
        .slice(0, TITLES_SHOWN)
        .map((title) => (
          <Thumb key={`${title.type}:${title.providerId}`} title={title} link={false} />
        )),
    },
    {
      href: "/admin/creators",
      icon: "spark",
      title: "Choose creators",
      what: "Add and remove the creators on the Youniverses page",
      count: creators.length,
      counted: creators.length === 1 ? "creator chosen" : "creators chosen",
      glimpse: (
        <Faces
          people={creators.map(({ name, photoUrl }) => ({
            username: name,
            name,
            picture: photoUrl,
          }))}
        />
      ),
    },
    ...(reviewers
      ? [
          {
            href: "/admin/reviewers",
            icon: "user" as const,
            title: "Choose reviewers",
            what: "Only you can add or remove reviewers",
            count: reviewers.length,
            counted: reviewers.length === 1 ? "reviewer" : "reviewers",
            glimpse: <Faces people={reviewers} />,
          },
        ]
      : []),
  ];

  return (
    <div className="page page--narrow">
      <PageHeader
        title="Moderation"
        lede={waiting.length > 0 ? `${waiting.join(" and ")} waiting` : "Nothing is waiting"}
      />
      <ul className="jobs">
        {jobs.map((job) => (
          <JobTile key={job.href} job={job} />
        ))}
      </ul>
      {me.isOwner && (
        <p className="hint jobs__test">
          <TestErrorReport />
          <span>Checks that app errors reach Sentry</span>
        </p>
      )}
    </div>
  );
}
