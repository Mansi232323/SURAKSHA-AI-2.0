import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import type { DetectionBox } from '../types/surveillance';

class SurveillanceDetector {
  private model: cocoSsd.ObjectDetection | null = null;
  private loadingPromise: Promise<cocoSsd.ObjectDetection> | null = null;
  private activeBackend = 'initializing';

  public isLoaded(): boolean {
    return this.model !== null;
  }

  public getBackendName(): string {
    return this.activeBackend;
  }

  public async loadModel(): Promise<cocoSsd.ObjectDetection> {
    if (this.model) return this.model;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      await tf.ready();
      try {
        if (tf.getBackend() !== 'webgl') {
          await tf.setBackend('webgl');
        }
      } catch {
        await tf.setBackend('cpu');
      }
      this.activeBackend = tf.getBackend() || 'cpu';
      const loaded = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
      this.model = loaded;
      return loaded;
    })();

    try {
      return await this.loadingPromise;
    } finally {
      this.loadingPromise = null;
    }
  }

  public async detect(
    source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
    minConfidence: number,
    enabledClasses: string[]
  ): Promise<{ detections: DetectionBox[]; inferenceMs: number }> {
    const model = await this.loadModel();
    const t0 = performance.now();
    const raw = await model.detect(source, 25, minConfidence);
    const inferenceMs = Number((performance.now() - t0).toFixed(1));

    const classSet = new Set(enabledClasses);
    const detections: DetectionBox[] = raw
      .filter((pred) => pred.score >= minConfidence && (classSet.size === 0 || classSet.has(pred.class)))
      .map((pred) => ({
        bbox: pred.bbox,
        class: pred.class,
        score: Number(pred.score.toFixed(3)),
      }));

    return { detections, inferenceMs };
  }
}

export const detectorInstance = new SurveillanceDetector();
