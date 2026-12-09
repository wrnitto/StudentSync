import { copyFileSync, mkdirSync } from "node:fs";

// Static hosts without rewrite rules serve <route>/index.html for each client route.
const routes = ["login", "create-account", "dashboard", "add", "tasks", "tasks/completed", "tasks/details", "courses", "edit", "calendar", "calendar/monthly", "calendar/weekly"];

for (const route of routes) {
  mkdirSync(`dist/${route}`, { recursive: true });
  copyFileSync("dist/index.html", `dist/${route}/index.html`);
}
