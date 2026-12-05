"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// A link to a path no one has requested yet, so its on-demand render (and prefetch) is slow on every run.
export function FreshLink() {
  const [href, setHref] = useState(null);
  useEffect(() => setHref(`/r${Date.now().toString(36)}`), []);
  return href && <Link id="fresh" href={href}>fresh (on demand, never rendered)</Link>;
}
