import { Image, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";

import { color, radio, tipo } from "../tema";

/** Same files as web/public/bancos. The rest show their initial over the bank color. */
const LOGOS: Record<string, ImageSourcePropType> = {
  BANCOLOMBIA: require("../../assets/bancos/BANCOLOMBIA.webp"),
  NEQUI: require("../../assets/bancos/NEQUI.webp"),
  DAVIPLATA: require("../../assets/bancos/DAVIPLATA.webp"),
  DAVIVIENDA: require("../../assets/bancos/DAVIVIENDA.webp"),
  WOMPI: require("../../assets/bancos/WOMPI.webp"),
  NU: require("../../assets/bancos/NU.webp"),
  LULO_BANK: require("../../assets/bancos/LULO_BANK.webp"),
  RAPPI: require("../../assets/bancos/RAPPI.webp"),
  BANCO_OCCIDENTE: require("../../assets/bancos/BANCO_OCCIDENTE.webp"),
  BANCO_CAJA_SOCIAL: require("../../assets/bancos/BANCO_CAJA_SOCIAL.webp"),
  BANCO_FALABELLA: require("../../assets/bancos/BANCO_FALABELLA.webp"),
};

type BankLogoProps = { bankKey: string; name: string; bankColor: string | null; size?: number };

export function BankLogo({ bankKey, name, bankColor, size = 44 }: BankLogoProps) {
  const box = { width: size, height: size };
  const logo = LOGOS[bankKey];
  if (logo !== undefined) {
    return <Image source={logo} style={[styles.box, box]} accessibilityIgnoresInvertColors importantForAccessibility="no" />;
  }
  return (
    <View style={[styles.box, box, { backgroundColor: bankColor ?? color.ink }]} importantForAccessibility="no-hide-descendants">
      <Text style={[tipo.cuerpoMedio, styles.initial]}>{name.charAt(0).toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radio.icono, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  initial: { color: color.card },
});
