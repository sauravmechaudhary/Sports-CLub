// Green success box or red error box. Renders nothing if there is no text.
export default function Alert({ type = 'success', children }) {
  if (!children) return null;
  const style = type === 'error' ? 'border-red-600 bg-red-50' : 'border-pitch-600 bg-pitch-50';
  return <div role="status" className={`rounded-lg border-l-4 px-4 py-3 font-medium ${style}`}>{children}</div>;
}
