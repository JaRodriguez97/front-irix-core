/* Servicio OCR - Capacitor OCR
   - Usa el plugin @jcesarmobile/capacitor-ocr (Google ML Kit por debajo).
   - Extrae placas con expresiones regulares comunes (ajusta a tu país).
*/

import { Injectable } from '@angular/core';
import { Ocr, RecognitionResult } from '@jcesarmobile/capacitor-ocr';

@Injectable({ providedIn: 'root' })
export class OcrService {
  // Patrones típicos (ajusta si lo necesitas):
  //  - ABC123  / ABC-123 / ABC 123
  //  - ABC123D (algunos países agregan un dígito/letra más)
  //  - AA123BB (alterno)
  private plateRegexes: RegExp[] = [
    /[A-Z]{3}\s*[-.\s]?\s*\d{3}[A-Z]?/g, // ABC123, ABC-123, ABC123D
  ];

  constructor() {}

  async recognize(imagePath: string): Promise<string[]> {
    try {
      // Pasar la imagen al OCR nativo
      const result = await Ocr.process({ image: imagePath });

      // Extraer y normalizar el texto
      // const texts = result.results.map((r) => r.text.toUpperCase().trim());
      // Unir todo el texto detectado
      const raw = result.results
        .map((r) => r.text)
        .join(' ')
        .toUpperCase();

      // extrae y normaliza posibles placas
      const found = new Set<string>();
      for (const rx of this.plateRegexes) {
        const matches = raw.match(rx) || [];
        matches.forEach((m) => {
          const norm = m.replace(/[.\s-]/g, '').trim(); // quita separadores
          found.add(norm);
        });
      }
      return Array.from(found);
    } catch (err) {
      console.error('Error OCR:', err);
      alert(err);
      return [];
    }
  }
}
