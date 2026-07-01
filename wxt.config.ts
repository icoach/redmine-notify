import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: "Redmine Notify",
    description:
      "Unofficial Redmine notification center and task inbox for self-hosted instances. Not affiliated with Redmine or RedmineX.",
    permissions: ["alarms", "notifications", "storage", "tabs"],
    optional_host_permissions: ["http://*/*", "https://*/*"],
    action: {
      default_title: "Redmine Notify",
    },
  },
});
