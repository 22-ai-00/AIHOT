import { defineModule } from "@aihot/contracts/modules";

export const zpdModule = defineModule({
  name: "zpd",
  pages: [
    { path: "zpd", file: "web/index.tsx", id: "zpd-index" },
    { path: "zpd/:slug", file: "web/detail.tsx", id: "zpd-detail" },
  ],
  apiPaths: [/^\/api\/zpd(?:\/|$)/],
});
