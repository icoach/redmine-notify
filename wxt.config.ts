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
      "Never miss what's going on in your Redmine. Get notified directly in your browser from multiple Redmine workspaces.",
    permissions: ["alarms", "storage"],
    optional_permissions: ["notifications"],
    optional_host_permissions: ["https://*/*"],
    action: {
      default_title: "Redmine Notify",
    },
  },
});
