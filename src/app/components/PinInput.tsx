"use client";

type Props = {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
  id?: string;
  size?: "md" | "lg";
};

/** Big, numeric-keypad friendly 4-digit PIN field. */
export default function PinInput({ value, onChange, autoFocus, id, size = "md" }: Props) {
  return (
    <input
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
      inputMode="numeric"
      pattern="\d{4}"
      maxLength={4}
      autoComplete="off"
      autoFocus={autoFocus}
      placeholder="••••"
      aria-label="4-digit PIN"
      className={`w-full rounded-xl bg-white/10 text-center font-mono tracking-[0.6em] outline-none ring-pink-500 placeholder:text-white/30 focus:ring-2 ${
        size === "lg" ? "py-4 text-3xl" : "py-2 text-xl"
      }`}
    />
  );
}
