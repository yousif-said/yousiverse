"use client";

import "./globals.css";
import type { ErrorInfo } from "next/error";
import { useEffect } from "react";
import { NOT_LOADED, Notice } from "@/components/states/notice";
import { reportError } from "@/lib/report-error";

export default function GlobalError({ error, retry }: ErrorInfo) {
  useEffect(() => {
    console.error(error);
    void reportError(error);
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body>
        <title>Something went wrong · Yousiverse</title>
        <main>
          <Notice {...NOT_LOADED}>
            <div className="notice__actions">
              <button type="button" className="btn btn--primary" onClick={retry}>
                Try again
              </button>

              <a className="btn btn--soft" href="/">
                Back to Home
              </a>
            </div>
          </Notice>
        </main>
      </body>
    </html>
  );
}
