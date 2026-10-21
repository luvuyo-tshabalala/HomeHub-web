import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle } from 'lucide-react';

/**
 * Standardized Form Input with floating label animation,
 * contextual iconography, focus ring styling, and inline validation.
 */
export default function FormInput({
  label,
  type = 'text',
  icon: Icon,
  value,
  onChange,
  placeholder = ' ',
  error,
  disabled = false,
  required = false,
  autoComplete,
  rightAction,
  id,
  min,
  max,
  step
}) {
  const [isFocused, setIsFocused] = useState(false);
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  const hasValue = value !== undefined && value !== null && value.toString().length > 0;
  const isLifted = isFocused || hasValue;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', marginBottom: '16px' }}>
      <motion.div
        animate={{
          boxShadow: isFocused
            ? '0 0 0 3px rgba(46, 125, 50, 0.22)'
            : '0 1px 2px rgba(0, 0, 0, 0.04)',
          borderColor: error
            ? '#EF4444'
            : isFocused
            ? 'var(--color-primary, #2E7D32)'
            : 'var(--border-color, #E2E8F0)',
        }}
        transition={{ duration: 0.18 }}
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
          borderRadius: '12px',
          border: '1.5px solid var(--border-color, #E2E8F0)',
          height: '52px',
          padding: '0 14px',
          gap: '10px',
          boxSizing: 'border-box',
          transition: 'background-color 0.2s ease',
        }}
      >
        {/* Contextual Icon with active color transition */}
        {Icon && (
          <div
            style={{
              color: isFocused
                ? 'var(--color-primary, #2E7D32)'
                : 'var(--text-secondary, #757575)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              transition: 'color 0.2s ease',
            }}
          >
            <Icon size={19} />
          </div>
        )}

        {/* Floating Label and Native Input Container */}
        <div style={{ position: 'relative', flex: 1, display: 'flex', height: '100%', alignItems: 'center' }}>
          {label && (
            <motion.label
              htmlFor={inputId}
              animate={{
                top: isLifted ? '8px' : '50%',
                fontSize: isLifted ? '11px' : '14px',
                color: error
                  ? '#EF4444'
                  : isFocused
                  ? 'var(--color-primary, #2E7D32)'
                  : 'var(--text-secondary, #757575)',
                fontWeight: isLifted ? 700 : 500,
              }}
              initial={false}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              style={{
                position: 'absolute',
                left: 0,
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
                lineHeight: 1,
              }}
            >
              {label} {required && <span style={{ color: '#EF4444' }}>*</span>}
            </motion.label>
          )}

          <input
            id={inputId}
            type={type}
            value={value}
            onChange={onChange}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            disabled={disabled}
            required={required}
            autoComplete={autoComplete}
            min={min}
            max={max}
            step={step}
            placeholder={isLifted ? placeholder : ''}
            style={{
              width: '100%',
              border: 'none',
              background: 'transparent',
              outline: 'none',
              fontSize: '14.5px',
              fontWeight: 500,
              color: 'var(--text-primary, #212121)',
              paddingTop: label ? (isLifted ? '14px' : '0') : '0',
              boxSizing: 'border-box',
            }}
          />
        </div>

        {/* Right contextual action (e.g., Show/Hide Password button) */}
        {rightAction && (
          <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
            {rightAction}
          </div>
        )}
      </motion.div>

      {/* Inline Animated Validation Error */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -6, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -6, height: 0 }}
            transition={{ duration: 0.2 }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: '#EF4444',
              fontSize: '12px',
              fontWeight: 600,
              marginTop: '5px',
              paddingLeft: '4px',
            }}
          >
            <AlertCircle size={14} />
            <span>{error}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

