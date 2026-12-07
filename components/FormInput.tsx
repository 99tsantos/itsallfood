import { Text, TextInput, type TextInputProps, View } from "react-native";

import { makeStyles, useTheme } from "../theme/ThemeProvider";
import { fontFamily, size } from "../theme/tokens";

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
    fontSize: 14,
    fontFamily: fontFamily.semibold,
    color: color.ink,
    marginBottom: 8,
  },
  input: {
    backgroundColor: color.ground,
    borderWidth: size.border,
    borderColor: color.controlBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: color.ink,
    fontFamily: fontFamily.regular,
  },
  inputError: {
    borderColor: color.danger,
  },
  errorText: {
    color: color.danger,
    fontSize: 13,
    marginTop: 6,
    fontFamily: fontFamily.regular,
  },
  helperText: {
    color: color.inkMuted,
    fontSize: 13,
    marginTop: 6,
    fontFamily: fontFamily.regular,
  },
}));
