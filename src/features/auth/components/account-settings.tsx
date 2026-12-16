"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

import {
  deleteAccount,
  loadProfile,
  type Profile,
  saveProfile,
  UsernameTakenError,
} from "../account";
import { signOut } from "../sign-out";
import { type AuthUser, useAuth } from "../use-auth";
import { profileSchema, USERNAME_MAX_LENGTH, validateForm } from "../validation";
import { FormAlert, FormField, readForm } from "./auth-form-parts";
import { NewPasswordForm } from "./new-password-form";

export function AccountSettings() {
  const auth = useAuth();
  if (auth.status !== "signed-in") {
    return (
      <div className="h-96 animate-pulse rounded-2xl bg-muted/60" aria-label="Loading" />
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <ProfileSection user={auth.user} />
      <PasswordSection />
      <SessionSection />
      <DeleteSection user={auth.user} />
    </div>
  );
}

function Section({
  title,
  description,
  children,
  tone = "default",
}: {
  title: string;
  description: string;
  children: ReactNode;
  tone?: "default" | "danger";
}) {
  return (
    <section
      className={
        tone === "danger"
          ? "rounded-2xl border border-destructive/30 bg-card p-6"
          : "rounded-2xl border bg-card p-6"
      }
    >
      <h2 className="font-heading text-xl font-medium">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function ProfileSection({ user }: { user: AuthUser }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Profile, string>>>({});
  const [message, setMessage] = useState<{
    tone: "error" | "success";
    text: string;
  } | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadProfile(user.id)
      .then((value) => !cancelled && setProfile(value))
      .catch((reason: unknown) => {
        console.error("Could not load the profile", reason);
        if (!cancelled) setProfile({ displayName: user.displayName ?? "", username: "" });
      });
    return () => {
      cancelled = true;
    };
  }, [user.id, user.displayName]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { data, errors: fieldErrors } = validateForm(
      profileSchema,
      readForm(event.currentTarget),
    );
    setMessage(null);
    setErrors(fieldErrors ?? {});
    if (!data) return;
    setPending(true);
    try {
      setProfile(await saveProfile(user.id, data));
      setMessage({ tone: "success", text: "Your profile was saved." });
    } catch (reason) {
      if (reason instanceof UsernameTakenError) {
        setErrors({ username: "That username is taken. Try another one." });
      } else {
        console.error("Could not save the profile", reason);
        setMessage({
          tone: "error",
          text: "Your profile couldn't be saved. Please try again.",
        });
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <Section
      title="Profile"
      description="How YUME greets you, and your public portfolio."
    >
      {profile === null ? (
        <div className="h-32 animate-pulse rounded-xl bg-muted/60" aria-label="Loading" />
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex max-w-sm flex-col gap-4">
          {message && <FormAlert tone={message.tone}>{message.text}</FormAlert>}
          <FormField
            name="displayName"
            label="Name"
            autoComplete="name"
            defaultValue={profile.displayName}
            error={errors.displayName}
          />
          <FormField
            name="username"
            label="Username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={USERNAME_MAX_LENGTH}
            defaultValue={profile.username}
            error={errors.username}
            hint="Your portfolio address. Letters, numbers and underscores."
          />
          {profile.username && (
            <p className="-mt-2 text-xs text-muted-foreground">
              Portfolio:{" "}
              <Link
                href={`/u/${profile.username}`}
                className="font-medium text-foreground underline-offset-4 hover:underline"
              >
                /u/{profile.username}
              </Link>
            </p>
          )}
          <FormField
            name="email"
            label="Email"
            type="email"
            value={user.email}
            readOnly
            disabled
            hint="The address you sign in with."
          />
          <Button type="submit" className="h-10 self-start" disabled={pending}>
            {pending ? "Saving…" : "Save profile"}
          </Button>
        </form>
      )}
    </Section>
  );
}

function PasswordSection() {
  const [saved, setSaved] = useState(false);
  return (
    <Section title="Password" description="Choose a new password for signing in.">
      <div className="flex max-w-sm flex-col gap-4">
        {saved && <FormAlert tone="success">Your password was changed.</FormAlert>}
        <NewPasswordForm submitLabel="Change password" onDone={() => setSaved(true)} />
      </div>
    </Section>
  );
}

function SessionSection() {
  const router = useRouter();
  return (
    <Section title="Sign out" description="Sign out of YUME on this device.">
      <Button
        variant="outline"
        onClick={async () => {
          await signOut();
          router.replace("/");
          router.refresh();
        }}
      >
        Sign out
      </Button>
    </Section>
  );
}

function DeleteSection({ user }: { user: AuthUser }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onDelete = async () => {
    setPending(true);
    setError(null);
    try {
      await deleteAccount(user.id);
      setOpen(false);
      router.replace("/");
      router.refresh();
    } catch (reason) {
      console.error("Could not delete the account", reason);
      setError(
        "Your account couldn't be fully deleted. Check your connection and try again; some uploaded images may already be gone.",
      );
      setPending(false);
    }
  };

  return (
    <Section
      tone="danger"
      title="Delete account"
      description="Permanently delete your account, every design in it and all uploaded images."
    >
      {error && (
        <div className="mb-4">
          <FormAlert tone="error">{error}</FormAlert>
        </div>
      )}
      <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <AlertDialogTrigger asChild>
          <Button variant="destructive">Delete account</Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes {user.email}, all designs saved in it and every
              uploaded image. It can&apos;t be undone. Designs saved only in this browser
              are not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Keep my account</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={(event) => {
                event.preventDefault();
                void onDelete();
              }}
            >
              {pending && <Loader2 className="animate-spin" />}
              {pending ? "Deleting…" : "Delete everything"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Section>
  );
}
