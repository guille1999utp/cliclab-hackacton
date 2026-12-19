import { ArrowRight01Icon, Camera01Icon, File01Icon, Image01Icon } from "@hugeicons/core-free-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import type { ReceiptFile } from "./panel-api";
import { color, espacio, radio, tipo } from "./tema";
import { texts } from "./texts";
import { Button, Icon, IconTile, Sheet, useToast, type IconShape } from "./ui";

const t = texts.upload;

type Option = { icon: IconShape; title: string; hint: string; testID: string; pick: () => Promise<ReceiptFile | null | "denied"> };

const extensionFor = (mimeType: string): string => (mimeType === "application/pdf" ? "pdf" : mimeType.split("/")[1] ?? "jpg");

const fromImage = (result: ImagePicker.ImagePickerResult): ReceiptFile | null => {
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (asset === undefined) return null;
  const mimeType = asset.mimeType ?? "image/jpeg";
  return { uri: asset.uri, name: asset.fileName ?? `comprobante.${extensionFor(mimeType)}`, mimeType };
};

const takePhoto = async (): Promise<ReceiptFile | null | "denied"> => {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return "denied";
  return fromImage(await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8 }));
};

const pickPhoto = async (): Promise<ReceiptFile | null | "denied"> =>
  fromImage(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 }));

const pickFile = async (): Promise<ReceiptFile | null | "denied"> => {
  const result = await DocumentPicker.getDocumentAsync({ type: ["image/*", "application/pdf"], copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (asset === undefined) return null;
  const mimeType = asset.mimeType ?? "application/octet-stream";
  return { uri: asset.uri, name: asset.name, mimeType };
};

const OPTIONS: Option[] = [
  { icon: Camera01Icon, title: t.camera, hint: t.cameraHint, testID: "upload-camera", pick: takePhoto },
  { icon: Image01Icon, title: t.gallery, hint: t.galleryHint, testID: "upload-gallery", pick: pickPhoto },
  { icon: File01Icon, title: t.file, hint: t.fileHint, testID: "upload-file", pick: pickFile },
];

export function UploadSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [file, setFile] = useState<ReceiptFile | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!visible) setFile(null);
  }, [visible]);

  const choose = async (option: Option) => {
    if (busy) return;
    setBusy(true);
    try {
      const picked = await option.pick();
      if (picked === "denied") {
        toast.show(option.testID === "upload-camera" ? t.cameraDenied : t.galleryDenied, "error");
      } else if (picked !== null) {
        setFile(picked);
      }
    } catch {
      toast.show(t.failed, "error");
    } finally {
      setBusy(false);
    }
  };

  const send = () => {
    if (file === null) return;
    onClose();
    router.push({ pathname: "/comprobante", params: { uri: file.uri, name: file.name, mime: file.mimeType } });
  };

  const isImage = file !== null && file.mimeType.startsWith("image/");

  return (
    <Sheet visible={visible} onClose={onClose} testID="upload-sheet">
      <Text style={tipo.seccion} maxFontSizeMultiplier={1.3} accessibilityRole="header">
        {t.title}
      </Text>
      {file === null ? (
        OPTIONS.map((option) => (
          <Pressable
            key={option.testID}
            onPress={() => void choose(option)}
            testID={option.testID}
            accessibilityRole="button"
            accessibilityLabel={option.title}
            disabled={busy}
            style={({ pressed }) => [styles.option, pressed ? styles.pressed : null]}
          >
            <IconTile icon={option.icon} />
            <View style={styles.optionText}>
              <Text style={tipo.cuerpoMedio}>{option.title}</Text>
              <Text style={tipo.detalle}>{option.hint}</Text>
            </View>
            <Icon icon={ArrowRight01Icon} tint={color.inkSoft} />
          </Pressable>
        ))
      ) : (
        <>
          <View style={styles.preview} testID="upload-preview">
            {isImage ? (
              <Image source={{ uri: file.uri }} style={styles.image} resizeMode="contain" />
            ) : (
              <View style={styles.pdf}>
                <IconTile icon={File01Icon} />
                <Text style={tipo.cuerpoMedio} numberOfLines={2}>
                  {file.name}
                </Text>
                <Text style={tipo.detalle}>{t.pdfPreview}</Text>
              </View>
            )}
          </View>
          <Button label={t.send} onPress={send} testID="upload-send" />
          <Button label={t.other} onPress={() => setFile(null)} testID="upload-other" variant="quiet" compact />
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: espacio.base,
    backgroundColor: color.paper,
    borderRadius: radio.campo,
    padding: espacio.base,
    minHeight: 72,
  },
  pressed: { backgroundColor: color.sand },
  optionText: { flex: 1, gap: 2 },
  preview: { backgroundColor: color.paper, borderRadius: radio.campo, overflow: "hidden", height: 360 },
  image: { width: "100%", height: "100%" },
  pdf: { flex: 1, alignItems: "center", justifyContent: "center", gap: espacio.s, padding: espacio.l },
});
