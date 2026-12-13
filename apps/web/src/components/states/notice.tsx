type Props = {
  title: string;

  text?: string;

  children: React.ReactNode;
};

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

export const NOT_LOADED = { title: "Failed to load" };
