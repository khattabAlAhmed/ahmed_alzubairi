import type messages from "./DashboardLibrary.json";

declare global {
  interface MessageNamespaces {
    DashboardLibrary: typeof messages;
  }
}
