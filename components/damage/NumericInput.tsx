"use client";

import React, { useState, useEffect, useRef } from "react";

export interface NumericInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
  value?: number;
  onChange?: (val: number) => void;
  onCommit?: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
  allowFloat?: boolean;
  allowEmpty?: boolean;
  fallbackValue?: number;
  className?: string;
}

/**
 * Natural Numeric Input Component
 *
 * Solves the controlled input backspacing issue by maintaining local raw text state.
 * Allows users to clear the field (e.g. 90 -> 9 -> "") and type new values (e.g. 1 or 10)
 * without premature 0-coercion, cursor jumps, or NaN calculations.
 */
export function NumericInput({
  value,
  onChange,
  onCommit,
  min = 1,
  max = 90,
  step = 1,
  allowFloat = false,
  allowEmpty = true,
  fallbackValue = 90,
  className = "",
  placeholder,
  disabled = false,
  ...props
}: NumericInputProps) {
  const [rawText, setRawText] = useState<string>(
    value !== undefined && !isNaN(value) ? String(value) : ""
  );
  const isFocused = useRef(false);

  // Sync internal raw text only when external value changes and input is not being actively typed into
  useEffect(() => {
    if (!isFocused.current) {
      if (value !== undefined && !isNaN(value)) {
        setRawText(String(value));
      } else if (allowEmpty) {
        setRawText("");
      }
    }
  }, [value, allowEmpty]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextText = e.target.value;
    setRawText(nextText);

    if (nextText.trim() === "") {
      if (!allowEmpty) {
        onChange?.(fallbackValue);
      }
      return;
    }

    const parsed = allowFloat ? parseFloat(nextText) : parseInt(nextText, 10);
    if (!isNaN(parsed)) {
      // Allow live updates when valid
      onChange?.(parsed);
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocused.current = false;
    const trimmed = rawText.trim();

    if (trimmed === "") {
      const def = fallbackValue ?? min ?? 1;
      setRawText(String(def));
      onChange?.(def);
      onCommit?.(def);
      return;
    }

    const parsed = allowFloat ? parseFloat(trimmed) : parseInt(trimmed, 10);
    if (isNaN(parsed)) {
      const def = fallbackValue ?? min ?? 1;
      setRawText(String(def));
      onChange?.(def);
      onCommit?.(def);
    } else {
      const clamped = Math.max(min, Math.min(max, parsed));
      setRawText(String(clamped));
      onChange?.(clamped);
      onCommit?.(clamped);
    }

    props.onBlur?.(e);
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocused.current = true;
    props.onFocus?.(e);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      (e.target as HTMLInputElement).blur();
    }
    props.onKeyDown?.(e);
  };

  return (
    <input
      type="text"
      inputMode={allowFloat ? "decimal" : "numeric"}
      value={rawText}
      onChange={handleChange}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      disabled={disabled}
      placeholder={placeholder}
      className={className}
      {...props}
    />
  );
}
