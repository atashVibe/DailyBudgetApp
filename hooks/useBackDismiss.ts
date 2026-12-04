import { useContext, useEffect, useRef } from "react";
import { NavigationContext } from "@react-navigation/native";
import { uiBackStack } from "../components/uiBackStack";

export function useBackDismiss(
  open: boolean,
  dismiss: () => void | boolean,
  {
    priority = 10,
    resetOnBlur = true,
  }: { priority?: number; resetOnBlur?: boolean } = {},
) {
  const navigation = useContext(NavigationContext);
  const latest = useRef(dismiss);
  latest.current = dismiss;
  useEffect(() => {
    if (!open) return;
    let remove: (() => void) | undefined;
    const arm = () => {
      remove?.();
      remove = uiBackStack.add(() => latest.current(), priority);
    };
    if (!navigation || navigation.isFocused() || priority >= 100) arm();
    const focus = navigation?.addListener("focus", arm);
    const blur = navigation?.addListener("blur", () => {
      if (resetOnBlur) {
        remove?.();
        remove = undefined;
        latest.current();
      } else if (priority < 100) {
        remove?.();
        remove = undefined;
      }
    });
    return () => {
      remove?.();
      focus?.();
      blur?.();
    };
  }, [open, priority, resetOnBlur, navigation]);
}
