import React from 'react';
import { ToolGuide, COMMON_LIMITS } from '../components/guides/ToolGuide';

/** /jpg-to-excel: a short guide that points to the free image to text tool and says what it does and does not give you. */
export default function Guide() {
  return (
    <ToolGuide
      path="/jpg-to-excel"
      title="JPG to text for Excel"
      metaTitle="JPG to Text for Excel: Local OCR"
      metaDescription="Read the text in a JPG and paste it into a spreadsheet. The tool reads text, not tables, and does not create .xlsx files."
      lead="Read the text in a JPG and paste it into a spreadsheet. It reads text, not tables."
      steps={["Open the image to text tool.", "Drop, paste or choose your JPG.", "Wait for the text to appear, then check it.", "Copy it and paste it into a sheet. In Excel, Data, Text to Columns can split each line into cells."]}
      notes={["It does not detect tables or columns. Every row of the picture comes out as a line of text.", "It does not create .xlsx files.", ...COMMON_LIMITS]}
      faqs={[{"question": "Can it export an Excel file?", "answer": "No. It gives plain text that you can paste into a spreadsheet."}, {"question": "Does it detect table structure?", "answer": "No. It reads lines of text. Columns are not detected, so you may need to split the lines yourself."}, {"question": "Can it read handwriting?", "answer": "Handwriting is often read badly. Printed text works far better."}]}
    />
  );
}
