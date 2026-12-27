import {
  Bone,
  HeadBones,
  HeaderBones,
  LoadingPage,
  PanelBones,
  PillBones,
  RowBones,
  ShelfBones,
  TabsBones,
  times,
} from "./skeleton";

export function LibrarySkeleton() {
  return (
    <LoadingPage>
      <HeaderBones lede={false} />
      <PillBones />
      <div className="toolbar">
        <Bone as="seg" width={380} />
        <Bone as="seg" width={120} />
      </div>
      {times(3).map((group) => (
        <section key={group} className="lgroup">
          <HeadBones />
          <ShelfBones />
        </section>
      ))}
    </LoadingPage>
  );
}

export function CalendarSkeleton() {
  return (
    <LoadingPage>
      <HeaderBones />
      <PillBones count={4} />
      <div className="cal section--tight">
        <div>
          <div className="cal__weekhead">
            <Bone as="d3" />
          </div>
          {times(4).map((day) => (
            <div key={day} className="day">
              <div className="day__date">
                <Bone as="text" width={36} />
                <Bone width={44} height={36} />
              </div>
              <div className="day__list">
                <RowBones className="rel" />
                {day % 2 === 0 && <RowBones className="rel" />}
              </div>
            </div>
          ))}
        </div>
        <aside className="cal__aside">
          <PanelBones height={292} />
          <PanelBones height={292} />
        </aside>
      </div>
    </LoadingPage>
  );
}

export function PeopleBones() {
  return (
    <div className="people-activity section--tight" role="status" aria-label="Loading">
      <Bone as="text" width={72} />
      {times(4).map((post) => (
        <div key={post} className="post">
          <Bone as="round" width={44} height={44} />
          <div>
            <Bone as="text" width="64%" />
            <Bone as="panel" height={96} className="mt-3.5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AlertsSkeleton() {
  return (
    <LoadingPage>
      <HeaderBones lede={false} />
      <TabsBones count={6} />
      <div className="section--tight">
        <HeadBones />
        {times(5).map((row) => (
          <div key={row} className="person">
            <Bone as="round" width={40} height={40} />
            <div>
              <Bone as="text" width={150} />
              <Bone as="text" width={230} className="mt-2" />
            </div>
          </div>
        ))}
      </div>
    </LoadingPage>
  );
}

export function HomeSkeleton() {
  return (
    <LoadingPage>
      <div className="hello">
        <Bone as="text" width={170} />
        <Bone as="d1" />
        <Bone as="lede" />
      </div>
      <div className="resume">
        <Bone as="surface" height={400} />
      </div>
      {times(2).map((shelf) => (
        <section key={shelf} className="section">
          <HeadBones sub />
          <ShelfBones />
        </section>
      ))}
    </LoadingPage>
  );
}
