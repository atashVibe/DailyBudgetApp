import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { uiBackStack } from "../components/uiBackStack";

// Returning to Dashboard collapses presentation only; Back never signs out.
export function useDashboardBack() {
  useFocusEffect(
    useCallback(() => {
      uiBackStack.collapseSections();
    }, []),
  );
}
