import { useState } from "react";
import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";

import { color, espacio, radio, tipo } from "../tema";

type FieldProps = Omit<TextInputProps, "style" | "placeholderTextColor"> & {
  label: string;
  error: string | null;
  errorTestID: string;
};

export function Field({ label, error, errorTestID, ...input }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={[tipo.detalle, styles.label]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        {...input}
        onFocus={(event) => {
          setFocused(true);
          input.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          input.onBlur?.(event);
        }}
        placeholderTextColor={color.inkFaint}
        style={[styles.input, focused ? styles.focused : null, error !== null ? styles.error : null]}
      />
      {error !== null ? (
        <Text style={[tipo.detalle, styles.errorText]} testID={errorTestID}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: espacio.xs },
  label: { color: color.ink },
  input: {
    ...tipo.cuerpo,
    minHeight: 56,
    borderWidth: 1.5,
    borderColor: color.line,
    borderRadius: radio.campo,
    paddingHorizontal: espacio.base,
    backgroundColor: color.card,
  },
  focused: { borderWidth: 2, borderColor: color.indigo },
  error: { borderWidth: 2, borderColor: color.danger },
  errorText: { color: color.danger },
});
