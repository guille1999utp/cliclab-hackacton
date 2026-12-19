const ease = [0.16, 1, 0.3, 1] as const;

/** Cambio de paso: el que sale se desenfoca y sube; el que entra se enfoca. */
export const blurStep = {
  initial: { opacity: 0, filter: "blur(18px)", y: 22 },
  animate: { opacity: 1, filter: "blur(0px)", y: 0 },
  exit: { opacity: 0, filter: "blur(18px)", y: -22 },
  transition: { duration: 0.5, ease },
};
