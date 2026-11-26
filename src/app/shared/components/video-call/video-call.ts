import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnDestroy, Output, ViewChild, computed, signal } from '@angular/core';

type MediaKind = 'camera' | 'mic' | 'screen';

@Component({
  selector: 'app-video-call',
  imports: [],
  templateUrl: './video-call.html',
  styleUrl: './video-call.scss'
})
export class VideoCall implements AfterViewInit, OnDestroy {
  @Input() kind: 'ai' | 'human' = 'human';
  @Input() participant = 'Tutor';
  @Input() topic = 'Acompañamiento académico';
  @Output() ended = new EventEmitter<number>();
  @ViewChild('room', { static: true }) private room!: ElementRef<HTMLDialogElement>;
  @ViewChild('cameraVideo', { static: true }) private cameraVideo!: ElementRef<HTMLVideoElement>;
  @ViewChild('screenVideo', { static: true }) private screenVideo!: ElementRef<HTMLVideoElement>;
  protected camera = signal(false);
  protected mic = signal(false);
  protected screen = signal(false);
  protected pending = signal<MediaKind | null>(null);
  protected chatOpen = signal(true);
  protected error = signal('');
  protected seconds = signal(0);
  protected draft = signal('');
  protected messages = signal<{ id: number; text: string; time: string }[]>([]);
  protected clock = computed(() => {
    const t = this.seconds();
    return [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60].map(n => String(n).padStart(2, '0')).join(':');
  });
  private streams: Partial<Record<MediaKind, MediaStream>> = {};
  private startedAt = 0;
  private timer?: ReturnType<typeof setInterval>;
  private destroyed = false;
  private ending = false;
  private cleaned = false;
  private previousFocus: HTMLElement | null = null;

  ngAfterViewInit(): void {
    this.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.room.nativeElement.showModal();
    this.startedAt = Date.now();
    this.timer = setInterval(() => this.seconds.set(Math.floor((Date.now() - this.startedAt) / 1000)), 1000);
  }

  protected initials(): string {
    return this.participant.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase() || '').join('') || 'TU';
  }

  protected async toggleMedia(kind: MediaKind): Promise<void> {
    if (this.pending() || this.ending) return;
    if (this.streams[kind]) { this.stop(kind); return; }
    this.error.set('');
    this.pending.set(kind);
    try {
      const devices = navigator.mediaDevices;
      if (!devices) throw new Error('No disponible');
      const stream = kind === 'screen'
        ? await devices.getDisplayMedia({ video: true, audio: false })
        : await devices.getUserMedia({ video: kind === 'camera', audio: kind === 'mic' });
      if (this.destroyed || this.ending) { stream.getTracks().forEach(t => t.stop()); return; }
      this.streams[kind] = stream;
      stream.getTracks().forEach(track => track.addEventListener('ended', () => {
        if (this.streams[kind] === stream) this.stop(kind);
      }));
      if (kind === 'camera') { this.cameraVideo.nativeElement.srcObject = stream; this.camera.set(true); }
      if (kind === 'screen') { this.screenVideo.nativeElement.srcObject = stream; this.screen.set(true); }
      if (kind === 'mic') this.mic.set(true);
    } catch {
      if (!this.destroyed && !this.ending) this.error.set(kind === 'screen'
        ? 'No se pudo compartir la pantalla. Verifica que tu navegador lo permita o vuelve a intentarlo.'
        : 'No se pudo acceder al dispositivo. Revisa los permisos del navegador y que esté conectado.');
    } finally { if (!this.destroyed) this.pending.set(null); }
  }

  private stop(kind: MediaKind): void {
    const stream = this.streams[kind];
    delete this.streams[kind];
    stream?.getTracks().forEach(t => t.stop());
    if (kind === 'camera') { this.camera.set(false); if (this.cameraVideo) this.cameraVideo.nativeElement.srcObject = null; }
    if (kind === 'screen') { this.screen.set(false); if (this.screenVideo) this.screenVideo.nativeElement.srcObject = null; }
    if (kind === 'mic') this.mic.set(false);
  }

  protected send(): void {
    const text = this.draft().trim();
    if (!text) return;
    this.messages.update(items => [...items, { id: Date.now(), text, time: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) }]);
    this.draft.set('');
  }

  protected cancel(event: Event): void { event.preventDefault(); this.finish(); }
  protected finish(): void {
    if (this.ending) return;
    this.ending = true;
    const duration = Math.max(0, Math.floor((Date.now() - this.startedAt) / 1000));
    this.cleanup();
    this.ended.emit(duration);
  }
  private cleanup(): void {
    if (this.cleaned) return;
    this.cleaned = true;
    clearInterval(this.timer);
    this.stop('camera'); this.stop('mic'); this.stop('screen');
    if (this.room?.nativeElement.open) this.room.nativeElement.close();
    if (this.previousFocus?.isConnected) this.previousFocus.focus();
  }
  ngOnDestroy(): void { this.destroyed = true; this.cleanup(); }
}
