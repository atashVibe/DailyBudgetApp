import { useCallback, useContext } from "react";
import { Platform } from "react-native";
import {
  CommonActions,
  DrawerActions,
  NavigationContext,
  type NavigationProp,
  type ParamListBase,
} from "@react-navigation/native";
import {
  handleNativeBack,
  hasDrawerBackHistory,
} from "../components/nativeBack";
import { uiBackStack } from "../components/uiBackStack";

export type BackNavigation = Pick<
  NavigationProp<ParamListBase>,
  "getState" | "dispatch" | "isFocused" | "addListener"
>;

export function useDrawerBack(override?: BackNavigation) {
  const inherited = useContext(NavigationContext);
  const navigation = override || inherited;
  return useCallback(() => {
    if (Platform.OS === "web" || !navigation) return false;
    const drawer = navigation.getState();
    if (drawer.type !== "drawer") return false;
    return handleNativeBack({
      dismissUi: () => uiBackStack.dismissTop(),
      atDashboard: () => drawer.routes[drawer.index].name === "dashboard",
      inDrawer: () => true,
      canGoBack: () => hasDrawerBackHistory(drawer.history),
      goBack: () =>
        navigation.dispatch({ ...CommonActions.goBack(), target: drawer.key }),
      goToDashboard: () =>
        navigation.dispatch({
          ...DrawerActions.jumpTo("dashboard"),
          target: drawer.key,
        }),
    });
  }, [navigation]);
}
