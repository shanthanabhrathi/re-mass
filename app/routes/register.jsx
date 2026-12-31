import { Form, Link, redirect, useActionData, useLoaderData, useNavigation } from "react-router";
import db from "../db.server";
import {
  createUserSession,
  getCurrentUser,
  hashPassword,
  safeRedirect,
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
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const rawRedirect = String(formData.get("redirectTo") || "/app/upsell");
  const redirectTo = rawRedirect === "/app" || rawRedirect.startsWith("/app?") ? "/app/upsell" : safeRedirect(rawRedirect, "/app/upsell");

  if (!email || !email.includes("@")) {
    return { error: "Please enter a valid email address." };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return { error: "An account with this email already exists." };
  }

  const user = await db.user.create({
    data: {
      email,
      name: name || null,
      passwordHash: hashPassword(password),
    },
  });

  return createUserSession(request, user.id, redirectTo);
};

export default function Register() {
  const { redirectTo } = useLoaderData();
  const actionData = useActionData();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const loginHref = `/login?${new URLSearchParams([["redirectTo", redirectTo]]).toString()}`;

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Create an account</h1>
        <p className={styles.subtitle}>Sign up to access your Re-Mass dashboard.</p>

        <Form method="post" reloadDocument className={styles.form}>
          <input type="hidden" name="redirectTo" value={redirectTo} />

          {actionData?.error && <div className={styles.error}>{actionData.error}</div>}

          <label className={styles.field}>
            <span>Name (optional)</span>
            <input
              className={styles.input}
              type="text"
              name="name"
              autoComplete="name"
              placeholder="Your name"
            />
          </label>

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
              autoComplete="new-password"
              required
              minLength={6}
              placeholder="At least 6 characters"
            />
          </label>

          <button className={styles.button} type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating account..." : "Create account"}
          </button>
        </Form>

        <div className={styles.footer}>
          Already have an account?{" "}
          <Link className={styles.link} to={loginHref}>
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
}
