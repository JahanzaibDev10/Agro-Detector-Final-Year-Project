declare module "react/jsx-runtime" {
  export { Fragment } from "react";
  export function jsx(
    type: React.ElementType,
    props: unknown,
    key?: string,
  ): React.ReactElement;
  export function jsxs(
    type: React.ElementType,
    props: unknown,
    key?: string,
  ): React.ReactElement;
}
