/** JSX adapter localizes text at the rendering boundary, including dynamic labels.
 * Data identifiers, user-provided content, images and input values are never rewritten.
 * Uses normal i18next subscriptions, without DOM mutation or external translation calls.
 */
import React, { type ReactNode } from "react";
import {
  jsx as reactJsx,
  jsxs as reactJsxs,
  Fragment,
} from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import i18n from "./index";
export { Fragment };
export namespace JSX {
  export type Element = React.JSX.Element;
  export type IntrinsicElements = React.JSX.IntrinsicElements;
  export type ElementChildrenAttribute = React.JSX.ElementChildrenAttribute;
  export type IntrinsicAttributes = React.JSX.IntrinsicAttributes;
  export type LibraryManagedAttributes<C, P> =
    React.JSX.LibraryManagedAttributes<C, P>;
}
function text(value: string): string {
  if (i18n.language !== "ur" || !value.trim()) return value;
  const key = value.trim();
  const exact = i18n.t(key);
  if (exact !== key) return value.replace(key, String(exact));
  if (key.includes("(illustrative)"))
    return key.replace("(illustrative)", "(مثالی)");
  if (/^\d+ active · \d+ suspended$/.test(key))
    return key.replace("active", "فعال").replace("suspended", "معطل");
  if (/^\d+ local · \d+ demo \/ supplementary$/.test(key))
    return key
      .replace("local", "مقامی")
      .replace("demo / supplementary", "نمائشی / اضافی");
  if (/^\d+ stars?$/.test(key)) return key.replace(/stars?/, "ستارے");
  if (key.startsWith("Include analysis context:"))
    return `تجزیے کا سیاق شامل کریں: ${String(i18n.t(key.slice(25).trim()))}`;
  const parts = key.match(/^([^:]+):\s*(.*)$/);
  if (parts && i18n.t(parts[1]) !== parts[1])
    return `${String(i18n.t(parts[1]))}: ${String(i18n.t(parts[2]))}`;
  const sentence = key.split(/(?<=[.!?])\s+/);
  if (sentence.length > 1)
    return sentence.map((s) => String(i18n.t(s))).join(" ");
  const normalized = key[0].toUpperCase() + key.slice(1).toLowerCase();
  if (i18n.exists(normalized, { lng: "ur" }))
    return value.replace(key, String(i18n.t(normalized)));
  return value;
}
function Text({ value }: { value: string }) {
  useTranslation();
  return text(value);
}
function translateChildren(children: ReactNode): ReactNode {
  if (typeof children === "string")
    return React.createElement(Text, { value: children });
  if (Array.isArray(children))
    return children.map((c, i) =>
      typeof c === "string"
        ? React.createElement(Text, { value: c, key: `text-${i}` })
        : React.isValidElement(c) && c.key === null
          ? React.cloneElement(c, { key: `element-${i}` })
          : c,
    );
  return children;
}
function Element({
  tag,
  attributes,
}: {
  tag: string;
  attributes: Record<string, unknown>;
}) {
  useTranslation();
  const next = { ...attributes };
  for (const key of ["placeholder", "title", "aria-label", "alt"])
    if (typeof next[key] === "string") next[key] = text(next[key] as string);
  return React.createElement(tag, next);
}
function localized(
  type: React.ElementType,
  props: Record<string, unknown> | null,
  key: string | undefined,
  multiple = false,
) {
  if (
    typeof type !== "string" ||
    ["svg", "path", "style", "script", "textarea", "title", "code"].includes(
      type,
    )
  ) {
    const next = { ...props };
    if (Array.isArray(next.children))
      next.children = React.Children.toArray(next.children as ReactNode);
    return (multiple ? reactJsxs : reactJsx)(type, next, key);
  }
  const next = { ...props };
  if (
    type === "option" &&
    next.value === undefined &&
    typeof next.children === "string"
  )
    next.value = next.children;
  if (next.children !== undefined)
    next.children = translateChildren(next.children as ReactNode);
  if (
    ["placeholder", "title", "aria-label", "alt"].some(
      (k) => typeof next[k] === "string",
    )
  )
    return reactJsx(Element, { tag: type, attributes: next }, key);
  return (multiple ? reactJsxs : reactJsx)(type, next, key);
}
export const jsx = (
  type: React.ElementType,
  props: Record<string, unknown> | null,
  key?: string,
) => localized(type, props, key);
export const jsxs = (
  type: React.ElementType,
  props: Record<string, unknown> | null,
  key?: string,
) => localized(type, props, key, true);
