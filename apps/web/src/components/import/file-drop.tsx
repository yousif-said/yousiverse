import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { unzipped } from "@/lib/unzip";

type Props = {
  files: File[];
  onChange: (files: File[]) => void;
};

/** Adds files to the ones already chosen. A file chosen again replaces its earlier copy. */
function withAdded(files: File[], added: File[]): File[] {
  const names = new Set(added.map((file) => file.name));
  return [...files.filter((file) => !names.has(file.name)), ...added];
}

/**
 * Where exported files go in: a target to drop them on, and an ordinary file input under it for
 * a keyboard or a screen reader. Files add up, so they can be brought over one at a time.
 */
export function FileDrop({ files, onChange }: Props) {
  const [over, setOver] = useState(false);
  const [unreadable, setUnreadable] = useState(false);

  async function add(chosen: File[]) {
    setUnreadable(false);
    try {
      onChange(withAdded(files, await unzipped(chosen)));
    } catch {
      setUnreadable(true);
    }
  }

  return (
    <>
      <label
        className="drop"
        htmlFor="import-files"
        data-over={over || undefined}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          void add([...event.dataTransfer.files]);
        }}
      >
        <Icon name="upload" size="lg" />
        <b>Drop or select files</b>
        <input
          id="import-files"
          type="file"
          multiple
          accept=".csv,.zip,text/csv,application/zip"
          className="sr-only"
          onChange={(event) => {
            void add([...(event.target.files ?? [])]);
            // Cleared so that choosing the same file again, after removing it, still counts.
            event.target.value = "";
          }}
        />
      </label>
      {unreadable && (
        <p role="alert" className="error">
          That zip could not be read. Unzip it yourself and add the CSV files inside.
        </p>
      )}
      {files.length > 0 && (
        <ul className="files" aria-label="Files to import">
          {files.map((file) => (
            <li key={file.name} className="chip">
              <span>{file.name}</span>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => onChange(files.filter((each) => each !== file))}
              >
                <Icon name="x" size="sm" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
