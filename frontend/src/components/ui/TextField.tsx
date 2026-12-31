// Text input from the prototype's ui/Input: 2px border, radius 12, bold text,
// sage border while focused, optional label above and error (or hint and
// character count) below. Optional
// leading/trailing slots (search icon, clear button) sit inside the field.

import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  I18nManager,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { colors } from '@/theme/colors';
import { Text } from './Text';

/** An iPhone's number keyboards have no key that closes them. */
const NUMBER_KEYBOARDS = ['number-pad', 'decimal-pad', 'phone-pad'];

type TextFieldProps = Omit<TextInputProps, 'className'> & {
  label?: string;
  /** Prototype uses small gray labels in sheets: "font-sans-bold text-xs text-brand-warmgray". */
  labelClassName?: string;
  error?: string;
  /** Gray help text below the field; an error replaces it. */
  hint?: string;
  /** "12 / 2000" below the field, at the end edge. Needs maxLength. */
  showCount?: boolean;
  /**
   * surface = default; muted = cream background (search fields);
   * form = large field (sign-up and log-in forms).
   */
  variant?: 'surface' | 'muted' | 'form';
  leading?: ReactNode;
  trailing?: ReactNode;
  /** Numbers and prices: always typed and shown left-to-right. */
  ltr?: boolean;
  /** Layout of the wrapper (flex-1, mt-4, …). */
  className?: string;
};

export function TextField({
  label,
  labelClassName = 'font-sans-bold text-sm',
  error,
  hint,
  showCount = false,
  variant = 'surface',
  leading,
  trailing,
  ltr = false,
  className = '',
  onFocus,
  onBlur,
  style,
  ...props
}: TextFieldProps) {
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  const form = variant === 'form';
  const border = error
    ? 'border-brand-danger'
    : focused
    ? 'border-brand-primary'
    : 'border-brand-border';
  const background =
    variant === 'muted' ? 'bg-brand-lightgray' : 'bg-brand-surface';
  const size = form ? 'py-4 text-base' : 'py-3 text-sm';
  const startPad = leading ? 'ps-10' : form ? 'ps-4' : 'ps-3';
  const endPad = trailing ? 'pe-9' : form ? 'pe-4' : 'pe-3';
  const message = error ?? hint;
  const count =
    showCount && props.maxLength
      ? `${(props.value ?? '').length} / ${props.maxLength}`
      : undefined;

  return (
    <View className={`gap-2 ${className}`}>
      {label && <Text className={labelClassName}>{label}</Text>}
      <View className="justify-center">
        <TextInput
          accessibilityLabel={props.accessibilityLabel ?? label}
          placeholderTextColor={colors.warmgray}
          // iPhone only: a bar above the keyboard with this button. Without it the keyboard stays over Send Offer.
          inputAccessoryViewButtonLabel={
            NUMBER_KEYBOARDS.includes(props.keyboardType ?? '')
              ? t('common.done')
              : undefined
          }
          className={`w-full rounded-xl border-2 font-sans-bold text-brand-espresso ${size} ${background} ${border} ${startPad} ${endPad}`}
          style={[ltr ? styles.ltr : styles.start, style]}
          onFocus={e => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...props}
        />
        {leading && (
          <View pointerEvents="none" className="absolute start-3">
            {leading}
          </View>
        )}
        {trailing && <View className="absolute end-2">{trailing}</View>}
      </View>
      {(message || count) && (
        <View className="flex-row items-start gap-3">
          <Text
            className={`flex-1 text-xs ${
              error
                ? 'font-sans-bold text-brand-danger-text'
                : 'font-sans-medium text-brand-warmgray'
            }`}
          >
            {message}
          </Text>
          {count && (
            <Text
              className="font-sans-bold text-xs text-brand-warmgray"
              style={styles.ltr}
            >
              {count}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ltr: { textAlign: 'left', writingDirection: 'ltr' },
  // Otherwise Android aligns by the typed text's script ("Apple" goes left
  // in Arabic); the prototype keeps input at the start edge.
  start: { textAlign: I18nManager.isRTL ? 'right' : 'left' },
});
