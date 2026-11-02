// Turn an error code ("session_full", "auth/wrong-password") into translated text.
export function errorText(t, err) {
  const code = String(err?.code || 'server_error').replace(/[/-]/g, '_');
  return t(`errors.${code}`, { defaultValue: t('errors.server_error') });
}
