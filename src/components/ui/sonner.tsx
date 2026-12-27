import * as React from "react"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { useTheme } from "@/lib/theme"
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  const [theme] = useTheme()

  return (
    <Sonner
      theme={theme}
      className="toaster group z-100"
      closeButton
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--glass-fill-strong)",
          "--normal-text": "var(--foreground)",
          "--normal-border": "var(--glass-border)",
          "--border-radius": "20px",
          "--error-bg":
            "color-mix(in oklab, var(--glass-fill), var(--destructive) 12%)",
          "--error-border":
            "color-mix(in oklab, var(--glass-border), var(--destructive) 40%)",
          "--error-text": "var(--destructive)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "glass text-sm text-foreground",
          error:
            "border-(--error-border)! bg-(--error-bg)! text-(--error-text)! [&_[data-description]]:text-(--error-text)! [&_[data-description]]:opacity-80",
          title: "font-medium leading-snug",
          description: "text-foreground/80!",
          actionButton:
            "glass-control rounded-lg px-2.5 py-1 text-xs font-medium text-foreground! bg-(--glass-control-fill)! hover:bg-(--glass-control-hover)!",
          closeButton: "glass-control rounded-full text-foreground",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
