import { Focus } from "./screens/Focus";
import { useEffect, useLayoutEffect, useRef } from "react";
import { ConstellationField } from "../fx/ConstellationField";
import { TopBar } from "../components/TopBar";
import { Home } from "./screens/Home";
import { DrillScreen } from "./screens/DrillScreen";
import { Faculties } from "./screens/Faculties";
import { PrePost } from "./screens/PrePost";
import { Settings } from "./screens/Settings";
import { useAppStore } from "./store";

export function App() {
  const screen = useAppStore((s) => s.screen);
  const loadSoundPrefs = useAppStore((s) => s.loadSoundPrefs);
  // drills and batteries get a quiet backdrop so nothing competes with a stimulus
  const calm = screen.name === "drill" || screen.name === "prepost";
  const main = useRef<HTMLElement>(null);
  const screenKey = screen.name === "drill" ? `drill-${screen.id}` : screen.name;
  const previous = useRef(screenKey);

  useLayoutEffect(() => {
    if (previous.current === screenKey) return;
    previous.current = screenKey;
    document.scrollingElement?.scrollTo?.(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [screenKey]);

  useEffect(() => {
    void loadSoundPrefs();
  }, [loadSoundPrefs]);

  return (
    <>
      {screen.name !== "focus" && <ConstellationField calm={calm} />}
      <div className="relative z-10 flex min-h-full w-full justify-center">
        <div className={`flex min-h-svh w-full flex-col px-4 pt-4 pb-7 sm:px-6 sm:pt-6 ${screen.name === "home" ? "max-w-[1056px]" : "max-w-3xl"}`}>
          <TopBar />
          <main
            ref={main}
            tabIndex={-1}
            key={screenKey}
            className="screen-enter flex flex-1 flex-col"
          >
            {screen.name === "home" && <Home />}
            {screen.name === "focus" && <Focus task={screen.task} pause={screen.pause} />}
            {screen.name === "drill" && (
              <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
                <DrillScreen key={screen.id} id={screen.id} />
              </div>
            )}
            {screen.name === "faculties" && <Faculties />}
            {screen.name === "prepost" && (
              <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
                <PrePost />
              </div>
            )}
            {screen.name === "settings" && (
              <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
                <Settings />
              </div>
            )}
          </main>
        </div>
      </div>
    </>
  );
}
