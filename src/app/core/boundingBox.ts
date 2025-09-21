import { Injectable } from '@angular/core';
import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';

interface DetectedObject {
  bbox: [number, number, number, number];
  class: string;
  score: number;
}

export interface VehicleDetection {
  bbox: [number, number, number, number]; // [x, y, width, height]
  class: string;
  score: number;
}

@Injectable({ providedIn: 'root' })
export class BoundingBoxService {
  private model: cocoSsd.ObjectDetection | null = null;
  private readonly VEHICLE_CLASSES = ['car', 'truck', 'bus'];
  private readonly CONFIDENCE_THRESHOLD = 0.5;

  async init(): Promise<void> {
    // Configurar TensorFlow para mejor rendimiento
    await tf.ready();
    console.log('✅ TensorFlow.js listo');
    console.log('Backend:', tf.getBackend());
    console.log('Memoria GPU disponible:', tf.memory());

    console.log('📥 Cargando modelo COCO-SSD...');

    // Cargamos el modelo más liviano
    this.model = await cocoSsd.load({
      base: 'lite_mobilenet_v2',
    });

    // Calentar el modelo con una imagen dummy
    await this.warmUpModel();
  }

  /**
   * Calienta el modelo con una imagen dummy para mejorar rendimiento
   */
  private async warmUpModel(): Promise<void> {
    if (!this.model) return;

    try {
      console.log('🔥 Calentando modelo de IA...');
      const dummyTensor = tf.zeros([1, 224, 224, 3]);
      await this.model.detect(dummyTensor as any);
      dummyTensor.dispose();
      console.log('✅ Modelo calentado');
    } catch (error) {
      console.warn('⚠️ Error calentando modelo:', error);
    }
  }

  async detectVehicles(
    image: HTMLImageElement | ImageData | HTMLCanvasElement | HTMLVideoElement
  ): Promise<VehicleDetection[]> {
    if (!this.model) await this.init();

    if (!this.model) throw new Error('No se pudo inicializar el modelo');

    // Detectar objetos en la imagen
    const predictions = await this.model.detect(image);

    // Filtrar solo vehículos con confianza superior al umbral
    return predictions
      .filter(
        (prediction: DetectedObject) =>
          this.VEHICLE_CLASSES.includes(prediction.class) &&
          prediction.score >= this.CONFIDENCE_THRESHOLD
      )
      .map((prediction: DetectedObject) => ({
        bbox: prediction.bbox,
        class: prediction.class,
        score: prediction.score,
      }));
  }

  dispose(): void {
    if ('dispose' in this.model!) {
      (this.model as any).dispose();
    }
  }
}
