import { useState } from 'react';

/**
 * Shared eye comfort (Sunglasses) mode hook.
 * Encapsulates the dimPreview state and derived filter style used in
 * LetterForm and DisputeGenerateModal previews.
 */
export function useEyeComfort() {
  const [dimPreview, setDimPreview] = useState(false);
  const toggle = () => setDimPreview(prev => !prev);
  const reset = () => setDimPreview(false);
  const filterStyle = dimPreview ? 'sepia(0.3) brightness(0.9)' : undefined;
  return { dimPreview, toggle, reset, filterStyle };
}
