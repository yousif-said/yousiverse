import { DialogDescription, DialogTitle } from "@yousiverse/ui/components/dialog";

type Props = { heading: string; title: string; art?: React.ReactNode };

export function AboutHead({ heading, title, art }: Props) {
  return (
    <div className="about-head">
      {art}
      <div className="min-w-0">
        <DialogTitle>{heading}</DialogTitle>
        <DialogDescription>
          <cite>{title}</cite>
        </DialogDescription>
      </div>
    </div>
  );
}
