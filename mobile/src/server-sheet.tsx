import { useEffect, useState } from "react";
import { Text } from "react-native";

import { API_URL } from "./config";
import { getServerUrl, normalizeServerUrl, setServerUrl } from "./pairing";
import { tipo } from "./tema";
import { texts } from "./texts";
import { Button, Field, Sheet, useToast } from "./ui";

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
      <Text style={tipo.seccion} maxFontSizeMultiplier={1.3}>
        {texts.server.title}
      </Text>
      <Text style={tipo.detalle}>{texts.server.help}</Text>
      <Field
        label={texts.server.label}
        error={error}
        errorTestID="server-error"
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
        onSubmitEditing={save}
      />
      <Button label={texts.server.save} onPress={save} testID="server-save" loading={saving} />
      <Button label={texts.server.reset} onPress={() => void persist(null)} testID="server-reset" variant="secondary" />
      <Button label={texts.server.cancel} onPress={onClose} testID="server-cancel" variant="quiet" compact />
    </Sheet>
  );
}
