import { DecimalPipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Filesystem, Directory } from '@capacitor/filesystem';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonItem,
  IonList,
  IonListHeader,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { BoundingBoxService, VehicleDetection } from '../core/boundingBox';
import { OcrService } from '../core/ocr';
import { PlateService } from '../core/plate';
import { IFFT } from '@tensorflow/tfjs';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  standalone: true,
  imports: [
    IonButton,
    IonToolbar,
    IonTitle,
    IonText,
    IonItem,
    IonListHeader,
    IonList,
    IonContent,
    DecimalPipe,
    IonHeader,
  ],
})
export class HomePage implements OnInit {
  loading = false;
  preview: string | null = null; // dataURL para vista previa
  plates: Array<{ vehicle: VehicleDetection; text: string }> = [];
  vehicles: VehicleDetection[] = [];

  constructor(
    private ocr: OcrService,
    private boundingBox: BoundingBoxService,
    private plateService: PlateService
  ) {}
  ngOnInit(): void {
    this.boundingBox.init();
  }

  async takePhoto() {
    try {
      this.loading = true;
      this.plates = [];
      this.preview = null;

      const photo = await Camera.getPhoto({
        quality: 100, // máxima calidad
        allowEditing: false,
        source: CameraSource.Camera, // fuerza uso de cámara
        resultType: CameraResultType.Uri, // obtenemos webPath (recomendado)
        saveToGallery: false,
        correctOrientation: true,
      });

      // El OCR necesita `file://...` (photo.path ya lo tiene)
      if (!photo.path) {
        throw new Error('La cámara no devolvió un path válido');
      }

      // Redimensionar imagen para mejor rendimiento
      const resizedDataUrl = await this.downscaleToMax(photo.webPath!, 1600);
      this.preview = resizedDataUrl;

      // 1. Detectar vehículos primero
      const img = await this.loadImage(resizedDataUrl);
      this.vehicles = await this.boundingBox.detectVehicles(img);

      // 2. Procesar cada vehículo detectado con OCR
      this.plates = [];
      let totalOcrTime = 0;

      for (const vehicle of this.vehicles) {
        const vehicleStartTime = Date.now();
        // Recortar la región del vehículo
        const vehicleDataUrl = await this.cropVehicleRegion(img, vehicle.bbox);

        // Convertir dataURL a base64 (remover el prefijo data:image/jpeg;base64,)
        const base64Data = vehicleDataUrl.split(',')[1];

        // Guardar en el sistema de archivos
        const fileName = `vehicle_${Date.now()}.jpg`;
        const savedFile = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Cache,
          recursive: true,
        });

        try {
          // Ejecutar OCR en la región del vehículo usando el path del archivo
          const plateText = await this.ocr.recognize(savedFile.uri);

          if (plateText.length > 0) {
            this.plates.push({
              vehicle,
              text: plateText.join(', '),
            });

            this.plateService.enviarPlacas(plateText).subscribe({
              next: (response) => {
                if (response)
                  alert(
                    'Placas encontradas exitosamente en la base de datos:' +
                      response.existentes.join(' ')
                  );
              },
              error: (error) => console.error('Error enviando placas:', error),
            });
          }
        } finally {
          // Limpiar el archivo temporal
          try {
            await Filesystem.deleteFile({
              path: fileName,
              directory: Directory.Cache,
            });
          } catch (e) {
            console.error('Error eliminando archivo temporal:', e);
          }
        }
      }
    } catch (e) {
      console.error(e);
      alert(e);
    } finally {
      this.loading = false;
    }
  }

  // Reduce la imagen manteniendo nitidez razonable (maxWidth px)
  private async downscaleToMax(src: string, maxWidth: number): Promise<string> {
    const img = await this.loadImage(src);
    const scale = Math.min(1, maxWidth / img.width);
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, w, h);

    // Opcional: ligero aumento de contraste
    // (comenta si no lo necesitas)
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const contrast = 1.1; // 10% más contraste
    const intercept = 128 * (1 - contrast);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.min(255, Math.max(0, data[i] * contrast + intercept)); // R
      data[i + 1] = Math.min(
        255,
        Math.max(0, data[i + 1] * contrast + intercept)
      ); // G
      data[i + 2] = Math.min(
        255,
        Math.max(0, data[i + 2] * contrast + intercept)
      ); // B
    }
    ctx.putImageData(imgData, 0, 0);

    // exporta con calidad alta JPEG
    return canvas.toDataURL('image/jpeg', 0.99);
  }

  private loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      // importante para Capacitor webPath
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  private async cropVehicleRegion(
    img: HTMLImageElement,
    bbox: [number, number, number, number]
  ): Promise<string> {
    const [x, y, width, height] = bbox;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, x, y, width, height, 0, 0, width, height);

    // Aumentar contraste en la región recortada
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    const contrast = 1.2; // 20% más contraste para la placa
    const intercept = 128 * (1 - contrast);

    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.min(255, Math.max(0, data[i] * contrast + intercept));
      data[i + 1] = Math.min(
        255,
        Math.max(0, data[i + 1] * contrast + intercept)
      );
      data[i + 2] = Math.min(
        255,
        Math.max(0, data[i + 2] * contrast + intercept)
      );
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.95);
  }
}
