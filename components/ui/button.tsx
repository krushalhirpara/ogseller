import { Slot } from "radix-ui";
import { cva } from "class-variance-authority";
const styles = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition hover:-translate-y-0.5",
  {
    variants: {
      variant: {
        primary:
          "bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-600/15",
        outline: "outlineBtn",
      },
    },
  },
);
export function Button({
  asChild,
  variant = "primary",
  className,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "primary" | "outline";
}) {
  const Component = asChild ? Slot.Root : "button";
  return <Component className={styles({ variant, className })} {...props} />;
}
