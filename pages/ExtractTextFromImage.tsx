import React from 'react';
import { ToolGuide, COMMON_LIMITS } from '../components/guides/ToolGuide';

/** /extract-text-from-image: a short guide that points to the free image to text tool and says what it does and does not give you. */
export default function Guide() {
  return (
    <ToolGuide
      path="/extract-text-from-image"
      title="Extract text from an image"
      metaTitle="Extract Text from an Image: Local OCR"
      metaDescription="Extract the text from an image in your browser. The image is not uploaded. You get plain text to copy or save as a .txt file."
      lead="Pull the text out of an image in your browser, without uploading it."
      steps={["Open the image to text tool.", "Drop, paste or choose your image.", "Wait for the text to appear, then check it.", "Copy it, or download it as a .txt file."]}
      notes={[...COMMON_LIMITS]}
      faqs={[{"question": "Is the image uploaded?", "answer": "No. The text is read in your browser. The Security page shows how to check that yourself."}, {"question": "What if the text has mistakes?", "answer": "Try a clearer or larger image. Accuracy is not guaranteed, so check the result before you rely on it."}, {"question": "Can it read several pages at once?", "answer": "No. It reads one image at a time."}]}
    />
  );
}
