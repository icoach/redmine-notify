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
      "Simple Redmine extension to help you receive notifications and manage your tasks. Works with multiple accounts. Developed by RedmineX.",
    permissions: ["alarms", "notifications", "storage", "tabs"],
    optional_host_permissions: ["http://*/*", "https://*/*"],
    action: {
      default_title: "Redmine Notify",
    },
  },
});
