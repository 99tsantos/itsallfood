import { Text, TextInput, type TextInputProps, View } from "react-native";

import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { radius, size, space, text } from "../theme/tokens";

type FormInputProps = {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: TextInputProps["keyboardType"];
  autoCapitalize?: TextInputProps["autoCapitalize"];
  autoCorrect?: boolean;
  autoComplete?: TextInputProps["autoComplete"];
  textContentType?: TextInputProps["textContentType"];
  secureTextEntry?: boolean;
  errorMessage?: string | null;
  helperMessage?: string | null;
  onBlur?: () => void;
};

export default function FormInput({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoCapitalize,
  autoCorrect,
  autoComplete,
  textContentType,
  secureTextEntry,
  errorMessage,
  helperMessage,
  onBlur,
}: FormInputProps) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={color.inkPlaceholder}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        autoComplete={autoComplete}
        textContentType={textContentType}
        secureTextEntry={secureTextEntry}
        onBlur={onBlur}
        style={[styles.input, errorMessage ? styles.inputError : null]}
      />
      {errorMessage ? (
        <Text style={styles.errorText}>{errorMessage}</Text>
      ) : null}
      {!errorMessage && helperMessage ? (
        <Text style={styles.helperText}>{helperMessage}</Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  label: {
    ...text.label,
    color: color.ink,
    marginBottom: space.sm,
  },
  input: {
    ...text.body,
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    color: color.ink,
  },
  inputError: {
    borderColor: color.danger,
  },
  errorText: {
    ...text.caption,
    color: color.danger,
    marginTop: space.sm,
  },
  helperText: {
    ...text.caption,
    color: color.inkMuted,
    marginTop: space.sm,
  },
}));
