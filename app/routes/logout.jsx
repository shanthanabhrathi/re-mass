import { logoutUser } from "../auth.server";

export const loader = async ({ request }) => {
  return logoutUser(request, "/login");
};

export const action = async ({ request }) => {
  return logoutUser(request, "/login");
};
