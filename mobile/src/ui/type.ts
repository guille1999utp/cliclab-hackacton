import type { TextStyle } from "react-native";

import { tipo } from "../tema";

const NARROW_WIDTH = 380;

export const portadaFor = (width: number): TextStyle =>
  width < NARROW_WIDTH ? { ...tipo.portada, fontSize: 36, lineHeight: 38 } : tipo.portada;
