import { defineWebModule } from "@aihot/web/modules";
import { IconSparkles } from "@aihot/web/components/icons";
import { L } from "@aihot/web/lib/i18n";

export const zpdWebModule = defineWebModule({
  name: "zpd",
  sidebar: {
    sectionKey: "zpd",
    section: L("认知拓展", "ZPD"),
    items: [
      {
        to: "/zpd",
        label: L("认知盲区 · ZPD", "ZPD Insights"),
        icon: IconSparkles,
        covers: ["/zpd"],
      },
    ],
  },
  tools: [
    {
      to: "/zpd",
      label: L("认知盲区 · ZPD", "ZPD Insights"),
      icon: <IconSparkles size={18} />,
    },
  ],
});
