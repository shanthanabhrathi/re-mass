import { Form, Link, redirect, useActionData, useLoaderData, useNavigation } from "react-router";
import db from "../db.server";
import {
  createUserSession,
  getCurrentUser,
  safeRedirect,
  verifyPassword,
} from "../auth.server";
import styles from "../styles/auth.module.css";

export const loader = async ({ request }) => {
  const url = new URL(request.url);
  const redirectTo = safeRedirect(url.searchParams.get("redirectTo"), "/app/upsell");
  const user = await getCurrentUser(request);

  if (user) {
    throw redirect(redirectTo);
  }

  return { redirectTo };
};

export const action = async ({ request }) => {
  const formData = await request.formData();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const rawRedirect = String(formData.get("redirectTo") || "/app/upsell");
  const redirectTo = rawRedirect === "/app" || rawRedirect.startsWith("/app?") ? "/app/upsell" : safeRedirect(rawRedirect, "/app/upsell");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  const user = await db.user.findUnique({ where: { email } });
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { error: "Invalid email or password." };
  }

  return createUserSession(request, user.id, redirectTo);
};

export default function Login() {
  const { redirectTo } = useLoaderData();
  const actionData = useActionData();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const registerHref = `/register?${new URLSearchParams([["redirectTo", redirectTo]]).toString()}`;

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Log in to Re-Mass</h1>
        <p className={styles.subtitle}>Enter your account credentials to continue.</p>

        <Form method="post" reloadDocument className={styles.form}>
          <input type="hidden" name="redirectTo" value={redirectTo} />

          {actionData?.error && <div className={styles.error}>{actionData.error}</div>}

          <label className={styles.field}>
            <span>Email</span>
            <input
              className={styles.input}
              type="email"
              name="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
            />
          </label>

          <label className={styles.field}>
            <span>Password</span>
            <input
              className={styles.input}
              type="password"
              name="password"
              autoComplete="current-password"
              required
              placeholder="••••••••"
            />
          </label>

          <button className={styles.button} type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Logging in..." : "Log in"}
          </button>
        </Form>

        <div className={styles.footer}>
          Don&apos;t have an account?{" "}
          <Link className={styles.link} to={registerHref}>
            Create one
          </Link>
        </div>
      </div>
    </div>
  );
}
