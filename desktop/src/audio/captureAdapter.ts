import { computeRms, encodeMonoPcm16Wav } from './wavEncoder';

export interface AudioInputDevice {
  deviceId: string;
  label: string;
}

export interface AudioLevelSample {
  rms: number;
  waveform: Float32Array;
}

export interface AudioCaptureCallbacks {
  onLevel?: (sample: AudioLevelSample) => void;
  onChunk?: (pcm: Float32Array, sampleRate: number) => void;
  onDeviceDisconnected?: () => void;
}

export interface AudioCaptureStopResult {
  wavBlob: Blob;
  durationSeconds: number;
  sampleRate: number;
  sampleCount?: number;
  rms?: number;
  peak?: number;
  deviceLabel?: string;
  contextState?: string;
}

export interface AudioCaptureAdapter {
  isSupported(): boolean;
  enumerateDevices(): Promise<AudioInputDevice[]>;
  start(deviceId?: string, callbacks?: AudioCaptureCallbacks): Promise<void>;
  stop(): Promise<AudioCaptureStopResult>;
  cancel(): void;
  dispose(): void;
}

const MAX_RECORDING_SECONDS = 300; // 5 min safety cap

/**
 * Browser/WebView implementation of AudioCaptureAdapter.
 * Releases every MediaStreamTrack, AudioNode, and AudioContext deterministically.
 */
export class BrowserAudioCaptureAdapter implements AudioCaptureAdapter {
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private chunks: Float32Array[] = [];
  private sampleRate = 16_000;
  private startedAt = 0;
  private totalSamples = 0;
  private activeDeviceLabel = '';
  private peakSample = 0;
  private rmsSumSq = 0;
  private endedHandler: (() => void) | null = null;

  public isSupported(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      typeof navigator.mediaDevices !== 'undefined' &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    );
  }

  public async enumerateDevices(): Promise<AudioInputDevice[]> {
    if (!this.isSupported() || !navigator.mediaDevices.enumerateDevices) {
      return [];
    }
    const all = await navigator.mediaDevices.enumerateDevices();
    return all
      .filter((d) => d.kind === 'audioinput')
      .map((d, idx) => ({
        deviceId: d.deviceId,
        label: d.label || `Microphone ${idx + 1}`,
      }));
  }

  public async start(deviceId?: string, callbacks?: AudioCaptureCallbacks): Promise<void> {
    this.cleanup();
    if (!this.isSupported()) {
      throw new Error('Microphone capture is not supported in this environment.');
    }

    const constraints: MediaStreamConstraints = {
      audio: deviceId
        ? {
            deviceId: { exact: deviceId },
            channelCount: 1,
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          }
        : {
            channelCount: 1,
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
      video: false,
    };

    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    this.stream = stream;

    const track = stream.getAudioTracks()[0];
    this.activeDeviceLabel = track?.label || 'Default Microphone';
    if (track) {
      this.endedHandler = () => {
        callbacks?.onDeviceDisconnected?.();
      };
      track.addEventListener('ended', this.endedHandler);
    }

    const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      this.cleanup();
      throw new Error('Web Audio API is unavailable.');
    }

    let context: AudioContext;
    try {
      context = new AudioCtx({ sampleRate: 16_000 });
    } catch {
      context = new AudioCtx();
    }
    this.context = context;
    if (context.state === 'suspended') {
      await context.resume();
    }
    this.sampleRate = context.sampleRate;
    this.chunks = [];
    this.totalSamples = 0;
    this.peakSample = 0;
    this.rmsSumSq = 0;
    this.startedAt = performance.now();

    const source = context.createMediaStreamSource(stream);
    this.sourceNode = source;

    // 4096-sample buffer keeps callback overhead low on Ryzen 5 laptops
    const processor = context.createScriptProcessor(4096, 1, 1);
    this.processorNode = processor;

    const maxSamples = this.sampleRate * MAX_RECORDING_SECONDS;
    processor.onaudioprocess = (event: AudioProcessingEvent) => {
      const input = event.inputBuffer.getChannelData(0);
      if (this.totalSamples < maxSamples) {
        const copy = new Float32Array(input.length);
        copy.set(input);
        this.chunks.push(copy);
        this.totalSamples += copy.length;
        for (let i = 0; i < copy.length; i++) {
          const s = copy[i] ?? 0;
          const a = Math.abs(s);
          if (a > this.peakSample) this.peakSample = a;
          this.rmsSumSq += s * s;
        }
      }
      if (callbacks?.onChunk) {
        callbacks.onChunk(input, this.sampleRate);
      }
      if (callbacks?.onLevel) {
        callbacks.onLevel({
          rms: computeRms(input),
          waveform: input,
        });
      }
    };

    source.connect(processor);
    processor.connect(context.destination);
  }

  public async stop(): Promise<AudioCaptureStopResult> {
    const sampleRate = this.sampleRate;
    const chunks = this.chunks;
    const totalSamples = this.totalSamples;
    const peak = Number(this.peakSample.toFixed(5));
    const rms =
      totalSamples > 0 ? Number(Math.sqrt(this.rmsSumSq / totalSamples).toFixed(5)) : 0;
    const deviceLabel = this.activeDeviceLabel;
    const contextState = this.context?.state ?? 'unknown';
    const durationSeconds =
      totalSamples > 0
        ? Number((totalSamples / sampleRate).toFixed(3))
        : this.startedAt > 0
          ? Number(((performance.now() - this.startedAt) / 1000).toFixed(3))
          : 0;

    this.cleanup();
    if (totalSamples === 0) {
      throw new Error(
        `No audio samples captured from "${deviceLabel}" (AudioContext state: ${contextState}). Check microphone permissions and selected input device.`,
      );
    }
    const wavBlob = encodeMonoPcm16Wav(chunks, sampleRate);
    return {
      wavBlob,
      durationSeconds,
      sampleRate,
      sampleCount: totalSamples,
      rms,
      peak,
      deviceLabel,
      contextState,
    };
  }

  public cancel(): void {
    this.cleanup();
  }

  public dispose(): void {
    this.cleanup();
  }

  private cleanup(): void {
    if (this.processorNode) {
      try {
        this.processorNode.onaudioprocess = null;
        this.processorNode.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.processorNode = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.sourceNode = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        if (this.endedHandler) {
          track.removeEventListener('ended', this.endedHandler);
        }
        try {
          track.stop();
        } catch {
          // Ignore stop errors
        }
      }
      this.stream = null;
    }
    this.endedHandler = null;
    if (this.context) {
      try {
        void this.context.close();
      } catch {
        // Ignore close errors
      }
      this.context = null;
    }
    this.chunks = [];
    this.totalSamples = 0;
    this.startedAt = 0;
  }
}
