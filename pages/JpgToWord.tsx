import React from 'react';
import { ToolGuide, COMMON_LIMITS } from '../components/guides/ToolGuide';

/** /jpg-to-word: a short guide that points to the free image to text tool and says what it does and does not give you. */
export default function Guide() {
  return (
    <ToolGuide
      path="/jpg-to-word"
      title="JPG to text for Word"
      metaTitle="JPG to Text for Word: Local OCR"
      metaDescription="Read the text in a JPG and paste it into Word. The tool gives you plain text to copy or save as a .txt file, not a Word document."
      lead="Read the text in a JPG and paste it into Word. You get plain text, not a Word file."
      steps={["Open the image to text tool.", "Drop, paste or choose your JPG.", "Wait for the text to appear, then check it.", "Copy it, or download a .txt file, and paste it into Word."]}
      notes={["It does not create a .docx file. Paste the text into Word or open the .txt file there.", ...COMMON_LIMITS]}
      faqs={[{"question": "Can I get a Word file?", "answer": "No. The tool gives plain text. Copy it into a Word document, or open the downloaded .txt file in Word."}, {"question": "Is formatting kept?", "answer": "No. Layout, fonts, tables and pictures are not kept; only the text is read."}, {"question": "Does it work with PNG as well as JPG?", "answer": "Yes. The tool accepts common image files; PNG and JPG are the ones to rely on."}]}
    />
  );
}
