import { computeRms, encodeMonoPcm16Wav } from './wavEncoder';

export interface LiveSegmentSlice {
  seq: number;
  sampleOffset: number;
  wavBlob: Blob;
  sampleCount: number;
  rms: number;
  isFinal: boolean;
  /** True when cut cleanly on a natural pause (zero overlap needed). */
  cutAtPause: boolean;
}

export interface LiveAudioBufferOptions {
  sampleRate?: number;
  /** Minimum speech duration before a natural pause triggers segment emission. */
  minSpeechSeconds?: number;
  /** Trailing silence duration that counts as a natural phrase boundary. */
  pauseSeconds?: number;
  /** Hard ceiling for continuous speech with no pause (safety fallback). */
  maxSegmentSeconds?: number;
  /** Overlap kept ONLY when forced to cut at maxSegmentSeconds (0 on clean pauses). */
  forcedOverlapSeconds?: number;
  /** Upper memory cap for queued unsubmitted PCM. */
  maxBufferedSeconds?: number;
  /** RMS below this threshold counts as silence / pause. */
  silenceRmsThreshold?: number;
  /** Legacy compatibility aliases (mapped safely to phrase scheduler). */
  segmentSeconds?: number;
  overlapSeconds?: number;
}

/**
 * Pause-aware bounded PCM phrase buffer for offline Live Typing (Phase 7.4.5).
 *
 * Cuts on natural speech pauses (clean zero-overlap phrase boundaries) so Faster Whisper
 * sees complete phrases like Accuracy Mode (~6% WER) instead of mid-word fixed slices
 * that trigger duplicate/hallucinated syllables ("Hello, hello", "Ty ty ty ty").
 */
export class LiveAudioBuffer {
  private sampleRate: number;
  private readonly minSpeechSeconds: number;
  private readonly pauseSeconds: number;
  private readonly maxSegmentSeconds: number;
  private readonly forcedOverlapSeconds: number;
  private readonly maxBufferedSeconds: number;
  private readonly silenceRmsThreshold: number;

  private minSpeechSamples = 0;
  private pauseSamples = 0;
  private maxSegmentSamples = 0;
  private forcedOverlapSamples = 0;
  private maxBufferedSamples = 0;

  private pending: Float32Array[] = [];
  private pendingSamples = 0;
  private speechDetected = false;
  private trailingSilenceSamples = 0;
  private tailOverlap: Float32Array = new Float32Array(0);
  private totalSamplesReceived = 0;
  private nextSeq = 0;
  private nextSampleOffset = 0;

  constructor(options: LiveAudioBufferOptions = {}) {
    this.sampleRate = options.sampleRate ?? 16_000;
    this.minSpeechSeconds = options.minSpeechSeconds ?? options.segmentSeconds ?? 2.0;
    this.pauseSeconds = options.pauseSeconds ?? 0.55;
    this.maxSegmentSeconds = options.maxSegmentSeconds ?? 10.0;
    this.forcedOverlapSeconds = options.forcedOverlapSeconds ?? options.overlapSeconds ?? 0.35;
    this.maxBufferedSeconds = options.maxBufferedSeconds ?? 30;
    this.silenceRmsThreshold = options.silenceRmsThreshold ?? 0.006;
    this._recomputeThresholds();
  }

  private _recomputeThresholds(): void {
    this.minSpeechSamples = Math.round(this.sampleRate * this.minSpeechSeconds);
    this.pauseSamples = Math.round(this.sampleRate * this.pauseSeconds);
    this.maxSegmentSamples = Math.round(this.sampleRate * this.maxSegmentSeconds);
    this.forcedOverlapSamples = Math.round(this.sampleRate * this.forcedOverlapSeconds);
    this.maxBufferedSamples = Math.round(this.sampleRate * this.maxBufferedSeconds);
  }

  public setSampleRate(rate: number): void {
    if (Number.isFinite(rate) && rate >= 8000 && rate <= 48000) {
      const rounded = Math.round(rate);
      if (rounded !== this.sampleRate) {
        this.sampleRate = rounded;
        this._recomputeThresholds();
      }
    }
  }

  public get bufferedSampleCount(): number {
    return this.pendingSamples;
  }

  public get currentSeq(): number {
    return this.nextSeq;
  }

  public reset(): void {
    this.pending = [];
    this.pendingSamples = 0;
    this.speechDetected = false;
    this.trailingSilenceSamples = 0;
    this.tailOverlap = new Float32Array(0);
    this.totalSamplesReceived = 0;
    this.nextSeq = 0;
    this.nextSampleOffset = 0;
  }

  public push(chunk: Float32Array): void {
    if (chunk.length === 0) return;
    const copy = new Float32Array(chunk.length);
    copy.set(chunk);
    this.pending.push(copy);
    this.pendingSamples += copy.length;
    this.totalSamplesReceived += copy.length;

    const rms = computeRms(copy);
    if (rms >= this.silenceRmsThreshold) {
      this.speechDetected = true;
      this.trailingSilenceSamples = 0;
    } else if (this.speechDetected) {
      this.trailingSilenceSamples += copy.length;
    }

    // Enforce bounded memory by dropping oldest unsubmitted samples only if severely backed up.
    while (this.pendingSamples > this.maxBufferedSamples && this.pending.length > 1) {
      const dropped = this.pending.shift();
      if (dropped) {
        this.pendingSamples -= dropped.length;
        this.nextSampleOffset += dropped.length;
      }
    }
  }

  /**
   * Ready when either:
   *  1) Natural phrase pause reached after at least `minSpeechSeconds` of buffered audio, OR
   *  2) Continuous speech reached `maxSegmentSeconds` hard safety ceiling.
   */
  public hasReadySegment(): boolean {
    if (this.pendingSamples === 0) return false;
    const pauseBoundary =
      this.speechDetected &&
      this.pendingSamples >= this.minSpeechSamples &&
      this.trailingSilenceSamples >= this.pauseSamples;
    const ceilingReached = this.pendingSamples >= this.maxSegmentSamples;
    return pauseBoundary || ceilingReached;
  }

  public takeSegment(forceFinal = false): LiveSegmentSlice | null {
    if (!forceFinal && !this.hasReadySegment()) {
      return null;
    }
    if (this.pendingSamples === 0) {
      return null;
    }

    const cutAtPause =
      !forceFinal &&
      this.speechDetected &&
      this.trailingSilenceSamples >= this.pauseSamples &&
      this.pendingSamples < this.maxSegmentSamples;

    const newAudio = this._flattenPending();
    const rms = computeRms(newAudio);
    const sampleOffset = this.nextSampleOffset;
    this.nextSampleOffset += newAudio.length;
    this.speechDetected = false;
    this.trailingSilenceSamples = 0;

    // On clean natural pause or final flush: ZERO overlap (prevents duplicate words/hallucinations).
    // Only keep a tiny overlap when forced to slice continuous speech at maxSegmentSeconds.
    const nextOverlap =
      forceFinal || cutAtPause || this.forcedOverlapSamples <= 0
        ? new Float32Array(0)
        : newAudio.length >= this.forcedOverlapSamples
          ? newAudio.slice(newAudio.length - this.forcedOverlapSamples)
          : newAudio.slice();

    if (!forceFinal && rms < this.silenceRmsThreshold) {
      this.tailOverlap = new Float32Array(0);
      return null;
    }

    const chunks = this.tailOverlap.length > 0 ? [this.tailOverlap, newAudio] : [newAudio];
    const wavBlob = encodeMonoPcm16Wav(chunks, this.sampleRate);
    const seq = this.nextSeq;
    this.nextSeq += 1;
    this.tailOverlap = nextOverlap;

    return {
      seq,
      sampleOffset,
      wavBlob,
      sampleCount: newAudio.length + (chunks.length > 1 ? (chunks[0]?.length ?? 0) : 0),
      rms,
      isFinal: forceFinal,
      cutAtPause,
    };
  }

  private _flattenPending(): Float32Array {
    const out = new Float32Array(this.pendingSamples);
    let pos = 0;
    for (const c of this.pending) {
      out.set(c, pos);
      pos += c.length;
    }
    this.pending = [];
    this.pendingSamples = 0;
    return out;
  }
}
