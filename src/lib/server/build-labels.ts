// Client-safe labels (builds.ts imports the database client).
export const USE_CASE_LABELS = {
  general: "General purpose",
  ai: "AI / accelerated compute",
  homelab: "Homelab",
  workstation: "Workstation",
  storage: "Storage server",
  virtualization: "Virtualisation host",
} as const;
