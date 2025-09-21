# IRIX Frontend Core

Aplicación móvil para reconocer placas vehiculares en tiempo real y enviarlas a un backend para su gestión. Utiliza inteligencia artificial para detectar vehículos y OCR optimizado para extraer el texto de las placas automáticamente.

## Arquitectura

### Estructura del Proyecto
```
src/
├── app/
│   ├── core/           # Servicios principales
│   │   ├── ocr.ts         # Reconocimiento de texto
│   │   ├── boundingBox.ts # Detección de vehículos
│   │   └── plate.ts       # Comunicación con backend
│   ├── home/           # UI y lógica de presentación
│   └── app.config.ts   # Configuración standalone
└── environments/       # Variables por entorno
```

### Diagrama de Flujo
```mermaid
graph TB
    subgraph Dispositivo[Dispositivo Móvil]
        C[Cámara] --> I[Imagen]
        I --> ML[TensorFlow COCO-SSD]
        ML --> |Regiones| OCR[OCR Nativo]
        OCR --> |Texto| P[Procesamiento]
    end
    
    subgraph Backend[Backend Service]
        API[REST API] --> DB[(Base de Datos)]
    end
    
    P --> |HTTP POST| API
    
    style Dispositivo fill:#f5f5f5,stroke:#333,stroke-width:2px
    style Backend fill:#f5f5f5,stroke:#333,stroke-width:2px
```

### Stack Tecnológico
- **Frontend Framework:**
  - Angular (v20.0.0)
  - Ionic Angular (v8.0.0)
  - Capacitor (v7.4.2) para APIs nativas

- **Machine Learning & OCR:**
  - TensorFlow.js (v3.21.0)
  - COCO-SSD (v2.2.2) para detección
  - @jcesarmobile/capacitor-ocr (v0.0.1)

- **Comunicación:**
  - HTTP REST con HttpClient
  - Fetch API para optimización

## Lógica de Negocio

1. **Captura de imagen:**
   ```typescript
   Input: Camera.getPhoto({
     quality: 100,
     source: CameraSource.Camera,
     resultType: CameraResultType.Uri
   })
   Output: {
     path: "file://...",      // URI nativo
     webPath: "capacitor://...", // URI web
     format: "jpeg"
   }
   ```
   - Redimensiona a máximo 1600px de ancho
   - Aumenta contraste 10% para mejor detección

2. **Detección de vehículos:**
   ```typescript
   Input: HTMLImageElement
   Output: VehicleDetection[] = [{
     bbox: [x, y, width, height],
     class: "car" | "truck" | "bus",
     score: 0.95  // confianza 0-1
   }]
   ```
   - Usa COCO-SSD para encontrar regiones de interés (car, bus, truck)
   - Filtra detecciones con score < 0.5

3. **Reconocimiento de placas:**
   ```typescript
   Input: string // URI de imagen recortada
   Output: string[] // Array de textos detectados
   ```
   - OCR nativo optimizado para placas
   - Expresiones regulares: /[A-Z]{3}\s*[-.\s]?\s*\d{3}[A-Z]?/g

4. **Envío de resultados:**
   ```typescript
   Input: {
     placas: string[]  // ["ABC123", "XYZ789"]
   }
   Output: Response<any> // Respuesta del backend
   ```
   - POST a `${environment.backend}/placas`
   - Manejo de errores HTTP

## API y Conexiones

### Backend API
- **Endpoint:** `${environment.backend}/placas`
- **Método:** POST
- **Request:**
  ```typescript
  {
    placas: string[]  // ["ABC123", "XYZ789"]
  }
  ```
- **Respuestas:**
  ```typescript
  // Éxito (200 OK)
  {
    status: "success",
    processed: number,    // cantidad de placas procesadas
    timestamp: string,    // ISO 8601
    data: {
      accepted: string[],   // placas aceptadas
      rejected: string[]    // placas con formato inválido
    }
  }

  // Error de validación (400 Bad Request)
  {
    status: "error",
    code: "VALIDATION_ERROR",
    message: string
  }

  // Error de servidor (500 Internal Server Error)
  {
    status: "error",
    code: "SERVER_ERROR",
    message: string
  }
  ```

### Servicios Core
- **OcrService:**
  - Inicializa worker OCR nativo
  - Gestiona ciclo de vida del procesamiento
  - Manejo de errores y timeouts

- **BoundingBoxService:**
  - Carga modelo COCO-SSD lazy (solo cuando se necesita)
  - Cache de modelo para reutilización
  - Filtrado de detecciones por confianza

- **PlateService:**
  - Gestión de peticiones HTTP al backend
  - Reintentos automáticos en caso de fallo
  - Cola de procesamiento para evitar sobrecarga

## Instalación y Ejecución
1. Instalar dependencias:
   ```bash
   npm install
   ```

2. Instalar plugins Capacitor:
   ```bash
   npx cap sync
   ```

3. Desarrollo local:
   ```bash
   npm start        # Servidor de desarrollo
   npm run watch    # Compilación con watch
   ```

4. Desarrollo Android:
   ```bash
   npm run dev      # Construye, añade Android y abre Android Studio
   ```

5. Compilación producción:
   ```bash
   npm run build    # Construye para producción
   npx cap sync     # Sincroniza cambios con nativo
   ```

## Versiones y Dependencias
### Core:
- Angular: v20.0.0
- Ionic Angular: v8.0.0
- RxJS: v7.8.0
- TypeScript: v5.8.0

### Capacitor (v7.4.2):
- @capacitor/android
- @capacitor/camera
- @capacitor/filesystem
- @capacitor/app
- @capacitor/haptics
- @capacitor/keyboard
- @capacitor/status-bar

### Machine Learning:
- @tensorflow/tfjs: v3.21.0
- @tensorflow-models/coco-ssd: v2.2.2

### OCR:
- @jcesarmobile/capacitor-ocr: v0.0.1

## Notas Técnicas
- Arquitectura standalone: sin NgModules, usando proveedores en `app.config.ts`
- APIs nativas: OCR y cámara vía plugins Capacitor
- Optimizaciones:
  - HttpClient con fetch API para mejor rendimiento
  - Pre-procesamiento de imágenes antes del OCR
  - Gestión de memoria con cleanup de recursos temporales
- ESLint configurado con reglas estrictas de TypeScript

## Requisitos del Sistema
- Node.js ≥ 18
- Android Studio + SDK
- JDK 17 o superior
- Gradle 8+
- Mínimo 4GB RAM (recomendado 8GB para desarrollo)
- Android API Level ≥ 21 (Android 5.0+)

## Contacto y soporte
Para dudas técnicas, contactar al equipo de desarrollo IRIX.
