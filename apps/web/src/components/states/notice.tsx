type Props = {
  title: string;
  /** What happened, when the title does not say it all. */
  text?: string;
  /** The way out: a link home, a button to try again. */
  children: React.ReactNode;
};

/** A page with nothing to show that says why and what to do next: not found, or not loaded. */
export function Notice({ title, text, children }: Props) {
  return (
    <div className="page page--narrow">
      <div className="empty empty--page">
        <h1 className="d2">{title}</h1>
        {text && <p>{text}</p>}
        {children}
      </div>
    </div>
  );
}

/** What to say when a page failed to load. The cause is logged, never shown. */
export const NOT_LOADED = { title: "Failed to load" };
