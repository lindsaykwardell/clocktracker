import { createApp, h } from "vue";
import "chart.js/auto";
import { Chart } from "chart.js";
import dataLabels from "chartjs-plugin-datalabels";
import Avatar from "../components/Avatar.vue";
import WinIcon from "../components/WinIcon.vue";
import GameGrid from "./GameGrid.vue";
import UserStatsSummary from "../components/UserStatsSummary.vue";
import GameNavigationBarGame from "../components/GameNavigationBarGame.vue";
import { friendHref } from "./context";
import App from "./Viewer.vue";
import List from "../components/List.vue";
import IconUI from "../components/IconUI.vue";
import Badge from "../components/Badge.vue";
import InfoHint from "../components/InfoHint.vue";
import "floating-vue/dist/style.css";
import Token from "../components/Token.vue";
import ReminderToken from "../components/ReminderToken.vue";
import "./style.css";

Chart.register(dataLabels);
Chart.defaults.animation = false;
Chart.defaults.plugins.datalabels.display = false;
const app = createApp(App);
const uiImages = import.meta.glob("../public/img/ui/{botc_head,investigator,living-scripts}.webp", { eager: true, import: "default" });
app.provide("archiveUiImages", Object.fromEntries(Object.entries(uiImages).map(([path, url]) => [path.split("/").pop()!.replace(".webp", ""), url])));
app.component("List", List);
app.component("Avatar", Avatar);
app.component("WinIcon", WinIcon);
app.component("GameOverviewGrid", GameGrid);
app.component("UserStatsSummary", UserStatsSummary);
app.component("GameNavigationBarGame", GameNavigationBarGame);
app.component("NuxtLink", {
  props: ["to"],
  setup:
    (props, { slots }) =>
    () => {
      if (typeof props.to === "string" && (props.to.startsWith("#") || props.to.startsWith("/game/"))) {
        return h("a", { href: props.to.replace(/^\/game\//, "#game/") }, slots.default?.());
      }
      if (typeof props.to === "string" && props.to.startsWith("/community/"))
        return h("a", { href: "#" + props.to.slice(1) }, slots.default?.());
      if (typeof props.to === "string" && props.to.startsWith("/@")) {
        const href = friendHref(props.to.slice(2));
        return href ? h("a", { href }, slots.default?.()) : h("span", slots.default?.());
      }
      const path =
        typeof props.to === "string" &&
        props.to.match(/^\/(roles|scripts)\/([^/?#]+)$/);
      return path
        ? h(
            "a",
            { href: "#browse/" + path[1] + "/" + path[2] },
            slots.default?.(),
          )
        : h("span", slots.default?.());
    },
});
function updateTooltip(el: HTMLElement, { value }: { value: unknown }) {
  el.title = typeof value === "string" ? value.replace(/<[^>]*>/g, " ") : "";
}
app.directive("tooltip", { mounted: updateTooltip, updated: updateTooltip });
app.component("Token", Token);
app.component("ReminderToken", ReminderToken);
app.component("InfoHint", InfoHint);
app.component("IconUI", IconUI);
app.component("Badge", Badge);
const stats = import.meta.glob(
  "../components/stats/{Player*,Storyteller*}.vue",
  { eager: true, import: "default" },
);
for (const [file, component] of Object.entries(stats)) {
  app.component(
    "Stats" + file.split("/").pop()!.replace(".vue", ""),
    component as import("vue").Component,
  );
}
const editorComponents = import.meta.glob("../components/{GameEditor,GameEditorGameResults,GameEditorGrimoireEvents,ButtonSubmenu,ImageUI,Dialog,ExpandingTextarea,MarkdownHelp,SelectScriptDialog,SelectedCommunityInput,Spinner,TagInput,TaggedUserInput,Toggle,TokenDialog,Alert,Grimoire,GrimoireTaggedUserInput,ReminderDialog,ShroudReminderDialog,GameOverviewList,Input,Loading}.vue", { eager: true, import: "default" });
for (const [path, component] of Object.entries(editorComponents)) {
  app.component(path.split("/").pop()!.replace(".vue", ""), component as import("vue").Component);
}
app.component("ClientOnly", { setup: (_, {slots}) => () => slots.default?.() });
app.mount("#archive");
if (window.archiveFolder) window.archiveFolder.unmount = () => app.unmount();
