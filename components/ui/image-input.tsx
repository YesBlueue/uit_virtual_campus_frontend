"use client";

import { useRef, useState } from "react";
import { ImageIcon, Link2, Loader2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ACCEPTED_IMAGE_TYPES, uploadImage } from "@/lib/api/uploads";
import { cn } from "@/lib/utils";
import { mediaUrl } from "@/lib/media";

/**
 * Image field: upload a photo from the device (stored in Supabase Storage),
 * or paste a link as a fallback. `value` / `onChange` hold the image URL.
 */
export function ImageInput({
  value,
  onChange,
  shape = "wide",
}: {
  value: string;
  onChange: (url: string) => void;
  /** Preview shape: "square" for logos, "wide" (16:9) for event and gallery photos. */
  shape?: "square" | "wide";
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLink, setShowLink] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      onChange(await uploadImage(file));
      setShowLink(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="grid gap-2">
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "grid shrink-0 place-items-center overflow-hidden rounded-control border border-(--border-default) bg-gray-100",
            shape === "square" ? "size-16" : "h-16 w-28",
          )}
        >
          {uploading ? (
            <Loader2 size={18} className="animate-spin text-icon-muted" />
          ) : value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(value)} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImageIcon size={18} className="text-icon-muted" />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
            <Upload size={14} />
            {uploading ? "Uploading…" : value ? "Replace photo" : "Upload photo"}
          </Button>
          {value && !uploading && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
              <X size={14} />
              Remove
            </Button>
          )}
          {!showLink && (
            <button
              type="button"
              onClick={() => setShowLink(true)}
              className="flex items-center gap-1 text-small text-muted hover:text-heading"
            >
              <Link2 size={13} />
              Use a link instead
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES.join(",")}
          className="hidden"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
      </div>
      {showLink && <Input value={value} placeholder="https://..." onChange={(event) => onChange(event.target.value)} />}
      {error ? (
        <p className="text-small text-error">{error}</p>
      ) : (
        <p className="text-small text-muted">JPG, PNG, WebP or GIF, up to 5 MB.</p>
      )}
    </div>
  );
}
