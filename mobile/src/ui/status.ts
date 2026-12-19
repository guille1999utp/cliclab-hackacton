import {
  AlertCircleIcon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  HelpCircleIcon,
} from "@hugeicons/core-free-icons";

import { estado } from "../tema";
import type { IconShape } from "./Icon";

export type StatusTone = "green" | "amber" | "gray" | "red";

type StatusLook = { bg: string; fg: string; dot: string; icon: IconShape };

export const statusLook: Record<StatusTone, StatusLook> = {
  green: { ...estado.ok, icon: CheckmarkCircle02Icon },
  amber: { ...estado.espera, icon: Clock01Icon },
  red: { ...estado.mal, icon: AlertCircleIcon },
  gray: { ...estado.neutro, icon: CancelCircleIcon },
};

export const notFoundIcon: IconShape = HelpCircleIcon;
