import { useEffect, useState } from "react";
import { AppState } from "react-native";

export function useReportDate(fixed?: Date) {
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    if (fixed) return;
    const update = () => setClock(new Date());
    const timer = setInterval(update, 60000);
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") update();
    });
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, [fixed]);
  return fixed || clock;
}
