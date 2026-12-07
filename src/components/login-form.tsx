import type * as React from 'react'
import { BrandMark } from '@/components/brand-mark'
import { GoogleIcon } from '@/components/google-icon'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

export function LoginForm({
  className,
  onSignIn,
  ...props
}: React.ComponentProps<'div'> & { onSignIn?: () => void; error?: string | null }) {
  return (
    <Card
      className={cn(
        'w-full max-w-md [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]',
        className,
      )}
      {...props}
    >
      <CardHeader className="items-center justify-items-center gap-1.5 text-center">
        <BrandMark />
        <CardTitle className="mt-4 text-2xl font-semibold tracking-tight">
          Welcome back
        </CardTitle>
        <CardDescription>Sign in to continue to Sinau</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        <Button
          variant="outline"
          onClick={onSignIn}
          className="h-12 w-full gap-3 rounded-2xl text-[0.95rem] font-medium hover:-translate-y-0.5"
        >
          <GoogleIcon />
          Continue with Google
        </Button>

        {/*{error ? (
          <p role="alert" className="text-center text-xs font-medium text-destructive">
            {error}
          </p>
        ) : null}*/}

        <div className="flex items-center gap-3">
          <Separator className="flex-1 bg-white/70 dark:bg-white/15" />
          <span className="text-xs tracking-wider text-muted-foreground uppercase">
            Secure sign-in
          </span>
          <Separator className="flex-1 bg-white/70 dark:bg-white/15" />
        </div>

        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          We only support Google accounts. By continuing you agree to our{' '}
          <a
            href="#"
            className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
          >
            Terms
          </a>{' '}
          and{' '}
          <a
            href="#"
            className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
          >
            Privacy Policy
          </a>
          .
        </p>
      </CardContent>
    </Card>
  )
}
