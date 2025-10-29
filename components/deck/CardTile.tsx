import { Badge } from "@/components/ui/badge";
import { useEffect, useRef, useState } from "react";

type Props = {
  name: string;
  count: number;
  url?: string | null;
  loading?: boolean;
};

export default function CardTile({ name, count, url, loading }: Props) {
  const [copied, setCopied] = useState(false);
  const hideTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, []);

  return (
    <div
      className="relative border rounded-sm overflow-hidden bg-card max-h-[140px] cursor-pointer"
      onClick={() => {
        // Show feedback immediately
        if (!copied) setCopied(true);
        if (hideTimer.current) window.clearTimeout(hideTimer.current);
        hideTimer.current = window.setTimeout(() => setCopied(false), 900);

        // Try to copy to clipboard (best-effort)
        try {
          if (typeof navigator !== "undefined" && navigator.clipboard) {
            navigator.clipboard.writeText(name).catch(() => {});
          }
        } catch {}
      }}
      aria-label={`Copy ${name} to clipboard`}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={name}
          className="w-full h-[140px] object-cover object-top"
          loading="lazy"
        />
      ) : (
        <div className="w-full h-[140px] flex items-center justify-center text-sm text-muted-foreground">
          {loading ? "Loading image..." : name}
        </div>
      )}
      <div className="absolute bottom-4 right-4">
        <Badge variant="default" className="text-xl">
          {count}
        </Badge>
      </div>
      {copied && (
        <div
          className="absolute top-2 left-2 rounded px-2 py-1 text-xs bg-black/70 text-white shadow"
          aria-live="polite"
        >
          Copied!
        </div>
      )}
      <div className="w-full h-full absolute top-0 border-10 border-black " />
    </div>
  );
}
