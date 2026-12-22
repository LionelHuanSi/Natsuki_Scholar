"use client";

import React, { useEffect, useRef, useState } from "react";
import { IconMoreHorizontal } from "@/components/Icons";

interface OverflowMenuProps {
  /** Nhãn truy cập (aria-label / title) cho nút dấu ba chấm. */
  label: string;
  /** Chấm nhỏ báo có cài đặt phụ đang bật (vd: giả lập lỗi 503 / bộ lọc). */
  badge?: boolean;
  /** Canh cạnh mở popover. */
  align?: "left" | "right";
  /** Độ rộng popover. */
  widthClass?: string;
  buttonClassName?: string;
  children: (close: () => void) => React.ReactNode;
}

/**
 * Menu phụ lục mở rộng dạng dấu ba chấm ("…") dùng chung toàn app.
 * Hỗ trợ đóng khi click ra ngoài, nhấn Escape, và trả focus về nút mở.
 */
export const OverflowMenu: React.FC<OverflowMenuProps> = ({
  label,
  badge = false,
  align = "right",
  widthClass = "w-72",
  buttonClassName = "",
  children,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="relative" ref={rootRef}>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        title={label}
        className={`relative p-2 rounded-lg border transition flex items-center justify-center ${
          open
            ? "border-slate-400 bg-slate-100 text-slate-900"
            : "border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:border-slate-300"
        } ${buttonClassName}`}
      >
        <IconMoreHorizontal size={16} />
        {badge && (
          <span
            className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white"
            aria-hidden="true"
          />
        )}
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute top-full mt-2 z-50 ${align === "right" ? "right-0" : "left-0"} ${widthClass} bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-fade-in`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
};
