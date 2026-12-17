import { Link } from "@tanstack/react-router";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary";

function cls(variant: Variant, block?: boolean, extra?: string) {
  return ["mc-btn", `mc-btn--${variant}`, block ? "mc-btn--block" : "", extra ?? ""]
    .filter(Boolean)
    .join(" ");
}

type ButtonProps = ComponentProps<"button"> & { block?: boolean };

export function PrimaryButton({ block, className, type, ...rest }: ButtonProps) {
  return <button type={type ?? "button"} className={cls("primary", block, className)} {...rest} />;
}

export function SecondaryButton({ block, className, type, ...rest }: ButtonProps) {
  return <button type={type ?? "button"} className={cls("secondary", block, className)} {...rest} />;
}

/** A router link styled as a mission control button (keeps real hrefs). */
export function ButtonLink(props: {
  variant: Variant;
  to: string;
  params?: Record<string, string>;
  search?: Record<string, unknown>;
  block?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      to={props.to as any}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      params={props.params as any}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      search={props.search as any}
      className={cls(props.variant, props.block, props.className)}
    >
      {props.children}
    </Link>
  );
}
