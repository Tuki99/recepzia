"use client";

// Ruby — tooltip ligero (hover + focus, accesible). Envuelve cualquier elemento.
import * as React from "react";

export default function Tooltip({
  content,
  children,
}: {
  content: React.ReactNode;
  children: React.ReactNode;
}) {
  const [show, setShow] = React.useState(false);
  return (
    <span
      className="ruby-tip-wrap"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      onFocus={() => setShow(true)}
      onBlur={() => setShow(false)}
      tabIndex={0}
    >
      {children}
      {show && (
        <span className="ruby-tip" role="tooltip">
          {content}
        </span>
      )}
    </span>
  );
}
