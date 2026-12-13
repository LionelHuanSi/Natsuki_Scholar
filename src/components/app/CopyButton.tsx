"use client";

import React, { useEffect, useRef, useState } from "react";
import { IconCheck, IconCopy } from "@/components/Icons";

/** Sao chép một chạm; hiện "Đã sao chép!" trong 2 giây (课题② task 13). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // rơi xuống cách dự phòng
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

interface CopyButtonProps {
  text: string;
  label: string;
  copiedLabel: string;
  disabled?: boolean;
}

export const CopyButton: React.FC<CopyButtonProps> = ({ text, label, copiedLabel, disabled }) => {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <button
      type="button"
      disabled={disabled || !text}
      onMouseDown={(e) => e.preventDefault()}
      onClick={async () => {
        if (await copyText(text)) {
          setCopied(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setCopied(false), 2000);
        }
      }}
      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition disabled:opacity-40 ${
        copied
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:border-slate-300"
      }`}
      aria-live="polite"
    >
      {copied ? <IconCheck size={11} /> : <IconCopy size={11} />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
};
