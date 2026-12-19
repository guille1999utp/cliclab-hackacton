import { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { API_URL } from "./config";
import { getServerUrl, normalizeServerUrl, setServerUrl } from "./pairing";
import { texts } from "./texts";
import { colors, fontSize, radius, spacing } from "./theme";
import { useToast } from "./toast";
import { Button, Sheet } from "./ui";

export function ServerSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!visible) return;
    setError(null);
    void getServerUrl().then(setValue);
  }, [visible]);

  const persist = async (url: string | null) => {
    setSaving(true);
    try {
      await setServerUrl(url);
      toast.show(texts.server.saved);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    const normalized = normalizeServerUrl(value);
    if (normalized === null) {
      setError(texts.server.invalid);
      return;
    }
    void persist(normalized);
  };

  return (
    <Sheet visible={visible} onClose={onClose} testID="server-sheet">
      <Text style={styles.title}>{texts.server.title}</Text>
      <Text style={styles.help}>{texts.server.help}</Text>
      <View style={styles.field}>
        <Text style={styles.label}>{texts.server.label}</Text>
        <TextInput
          testID="server-input"
          accessibilityLabel="server-input"
          value={value}
          onChangeText={(next) => {
            setValue(next);
            setError(null);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder={API_URL}
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          onSubmitEditing={save}
        />
        {error !== null ? (
          <Text style={styles.error} testID="server-error" accessibilityLabel="server-error">
            {error}
          </Text>
        ) : null}
      </View>
      <Button label={texts.server.save} onPress={save} testID="server-save" loading={saving} />
      <Button label={texts.server.reset} onPress={() => void persist(null)} testID="server-reset" variant="secondary" />
      <Button label={texts.server.cancel} onPress={onClose} testID="server-cancel" variant="link" />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.lg, fontWeight: "700", color: colors.text },
  help: { fontSize: fontSize.sm, color: colors.textMuted },
  field: { gap: spacing.xs },
  label: { fontSize: fontSize.sm, fontWeight: "600", color: colors.text },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: fontSize.md,
    color: colors.text,
    backgroundColor: colors.background,
  },
  error: { color: colors.red, fontSize: fontSize.sm },
});
