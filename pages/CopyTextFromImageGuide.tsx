import React from 'react';
import { ToolGuide, COMMON_LIMITS } from '../components/guides/ToolGuide';

/** /copy-text-from-image: a short guide that points to the free image to text tool and says what it does and does not give you. */
export default function Guide() {
  return (
    <ToolGuide
      path="/copy-text-from-image"
      title="Copy text from an image"
      metaTitle="Copy Text from an Image: Local OCR"
      metaDescription="Copy the text from a screenshot or photo. The text is read in your browser and the image is not uploaded."
      lead="Copy the text from a screenshot or photo, read in your browser."
      steps={["Open the image to text tool.", "Drop, paste or choose your screenshot or photo.", "Wait for the text to appear.", "Use the copy button, then paste the text where you need it."]}
      notes={[...COMMON_LIMITS]}
      faqs={[{"question": "Can I paste a screenshot straight in?", "answer": "Yes. You can paste an image from the clipboard into the tool."}, {"question": "Does it keep the layout?", "answer": "No. It gives plain text without layout or formatting."}, {"question": "Is the image uploaded?", "answer": "No. The text is read in your browser."}]}
    />
  );
}
