import {
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";

import { colors } from "../theme/colors";

type FormInputProps = {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: TextInputProps["keyboardType"];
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
  errorMessage,
  helperMessage,
  onBlur,
}: FormInputProps) {
  return (
    <View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.darkNavyPlaceholder}
        keyboardType={keyboardType}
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

const styles = StyleSheet.create({
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.darkNavy,
    marginBottom: 8,
  },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.dividerGray,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.darkNavy,
  },
  inputError: {
    borderColor: colors.errorRed,
  },
  errorText: {
    color: colors.errorRed,
    fontSize: 13,
    marginTop: 6,
  },
  helperText: {
    color: colors.mutedGray,
    fontSize: 13,
    marginTop: 6,
  },
});
